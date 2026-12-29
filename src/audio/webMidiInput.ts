// made by alienGraphs | Client-side Web MIDI API input controller with velocity and CC64 sustain support

// ===== TYPES =====
export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
  state: string;
}

export type ParsedMidiEvent =
  | { type: 'noteOn'; midi: number; velocity: number; channel: number }
  | { type: 'noteOff'; midi: number; channel: number }
  | { type: 'sustain'; down: boolean; value: number; channel: number }
  | { type: 'other' };

export interface WebMidiCallbacks {
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
  onSustainChange: (down: boolean) => void;
  onDevicesChanged: (devices: MidiDeviceInfo[], selectedId: string, connected: boolean) => void;
}

interface MidiPortLike {
  id: string;
  name?: string | null;
  manufacturer?: string | null;
  state?: string;
  onmidimessage: ((event: { data: Uint8Array | null }) => void) | null;
}

interface MidiAccessLike {
  inputs: Map<string, MidiPortLike>;
  onstatechange: (() => void) | null;
}

// ===== PURE MIDI MESSAGE PARSER =====
export function parseMidiMessage(data: Uint8Array | number[] | null | undefined): ParsedMidiEvent {
  if (!data || data.length < 2) return { type: 'other' };
  const status = data[0] & 0xf0;
  const channel = data[0] & 0x0f;
  const d1 = data[1] & 0x7f;
  const d2 = data.length > 2 ? data[2] & 0x7f : 0;

  if (status === 0x90) {
    if (d1 < 21 || d1 > 108) return { type: 'other' };
    if (d2 === 0) return { type: 'noteOff', midi: d1, channel };
    return { type: 'noteOn', midi: d1, velocity: Math.max(0.08, Math.min(1, d2 / 127)), channel };
  }

  if (status === 0x80) {
    if (d1 < 21 || d1 > 108) return { type: 'other' };
    return { type: 'noteOff', midi: d1, channel };
  }

  if (status === 0xb0 && d1 === 64) {
    return { type: 'sustain', down: d2 >= 64, value: d2, channel };
  }

  return { type: 'other' };
}

// ===== WEB MIDI INPUT CONTROLLER =====
export class WebMidiInput {
  private access: MidiAccessLike | null = null;
  private callbacks: WebMidiCallbacks;
  private selectedDeviceId = 'all';
  private devices: MidiDeviceInfo[] = [];
  private activeMidis = new Set<number>();
  private sustainDown = false;
  private connected = false;

  constructor(callbacks: WebMidiCallbacks) {
    this.callbacks = callbacks;
  }

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof (navigator as Navigator & { requestMIDIAccess?: unknown }).requestMIDIAccess === 'function';
  }

  public isConnected(): boolean {
    return this.connected;
  }

  public isSustainDown(): boolean {
    return this.sustainDown;
  }

  public getDevices(): MidiDeviceInfo[] {
    return this.devices;
  }

  public getSelectedDeviceId(): string {
    return this.selectedDeviceId;
  }

  public getActiveMidis(): Set<number> {
    return this.activeMidis;
  }

  public async connect(): Promise<{ ok: boolean; devices: MidiDeviceInfo[]; error?: string }> {
    if (!this.isSupported()) {
      return { ok: false, devices: [], error: 'Web MIDI is not supported in this browser (use Chrome, Edge, or Android Chrome).' };
    }
    try {
      const nav = navigator as Navigator & { requestMIDIAccess: (opts?: { sysex?: boolean }) => Promise<MidiAccessLike> };
      this.access = await nav.requestMIDIAccess({ sysex: false });
      this.connected = true;
      this.access.onstatechange = () => this.refreshDevices();
      this.refreshDevices();
      return { ok: true, devices: this.devices };
    } catch (err) {
      this.connected = false;
      const msg = err instanceof Error ? err.message : 'Could not access MIDI devices.';
      return { ok: false, devices: [], error: msg };
    }
  }

  public selectDevice(deviceId: string): void {
    this.selectedDeviceId = deviceId;
    this.releaseAllActiveNotes();
    this.bindInputs();
    this.callbacks.onDevicesChanged(this.devices, this.selectedDeviceId, this.connected);
  }

  public disconnect(): void {
    if (this.access) {
      this.access.onstatechange = null;
      for (const port of this.access.inputs.values()) {
        port.onmidimessage = null;
      }
      this.access = null;
    }
    this.connected = false;
    this.devices = [];
    this.selectedDeviceId = 'all';
    this.releaseAllActiveNotes();
    if (this.sustainDown) {
      this.sustainDown = false;
      this.callbacks.onSustainChange(false);
    }
    this.callbacks.onDevicesChanged([], 'all', false);
  }

  // ===== DEVICE BINDING & MESSAGE ROUTING =====
  private refreshDevices(): void {
    if (!this.access) return;
    const list: MidiDeviceInfo[] = [];
    for (const port of this.access.inputs.values()) {
      if (port.state === 'disconnected') continue;
      list.push({
        id: port.id,
        name: (port.name || 'MIDI Piano').trim(),
        manufacturer: (port.manufacturer || '').trim(),
        state: port.state || 'connected',
      });
    }
    this.devices = list;
    if (this.selectedDeviceId !== 'all' && !list.some((d) => d.id === this.selectedDeviceId)) {
      this.selectedDeviceId = 'all';
    }
    this.bindInputs();
    this.callbacks.onDevicesChanged(this.devices, this.selectedDeviceId, this.connected);
  }

  private bindInputs(): void {
    if (!this.access) return;
    for (const port of this.access.inputs.values()) {
      const shouldListen = this.selectedDeviceId === 'all' || port.id === this.selectedDeviceId;
      port.onmidimessage = shouldListen ? (ev) => this.handleMidiMessage(ev.data) : null;
    }
  }

  public handleMidiMessage(data: Uint8Array | number[] | null): void {
    const parsed = parseMidiMessage(data);
    if (parsed.type === 'noteOn') {
      this.activeMidis.add(parsed.midi);
      this.callbacks.onNoteOn(parsed.midi, parsed.velocity);
    } else if (parsed.type === 'noteOff') {
      this.activeMidis.delete(parsed.midi);
      this.callbacks.onNoteOff(parsed.midi);
    } else if (parsed.type === 'sustain') {
      if (this.sustainDown !== parsed.down) {
        this.sustainDown = parsed.down;
        this.callbacks.onSustainChange(parsed.down);
      }
    }
  }

  private releaseAllActiveNotes(): void {
    for (const midi of this.activeMidis) {
      this.callbacks.onNoteOff(midi);
    }
    this.activeMidis.clear();
  }
}
