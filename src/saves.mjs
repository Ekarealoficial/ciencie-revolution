const DATABASE = 'ciencie-revolution';
const STORAGE_KEY = DATABASE + '.saves.v1';
const FORMAT = 'ciencie-revolution';
const MAX_LENGTH = 24 * 1024 * 1024;
const COLONIES = 'colonias';
const METADATA = 'metadatos';
const modeOf = data => data.mode === 'creative' ? 'creative' : 'survival';
const copy = value => structuredClone(value);

function generatedId() {
  return globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}

function snapshotValid(data) {
  return data && data.version === 1 && typeof data.seed === 'string'
    && data.world && typeof data.world === 'object' && data.world.seed === data.seed
    && data.liquids && typeof data.liquids === 'object'
    && Array.isArray(data.units) && Array.isArray(data.stations) && Array.isArray(data.stores)
    && data.jobs && typeof data.jobs === 'object'
    && Number.isFinite(data.hours) && data.hours >= 0
    && Number.isFinite(data.elapsed) && data.elapsed >= 0;
}

function nameOf(name) {
  return String(name ?? '').trim().slice(0, 90) || 'Partida de Ramaje';
}

function metadata(record) {
  const { data, ...fields } = record;
  return fields;
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction(db, names, mode, work) {
  const tx = db.transaction(names, mode);
  const finished = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error('No se pudo terminar la operación de guardado.'));
    tx.onabort = () => reject(tx.error || new Error('Se interrumpió la operación de guardado.'));
  });
  const [result] = await Promise.all([work(tx), finished]);
  return result;
}

function parseFile(text) {
  if (typeof text !== 'string' || text.length > MAX_LENGTH) throw new Error('El tamaño de la partida supera el límite de importación.');
  let envelope;
  try {
    envelope = JSON.parse(text, (key, value) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') throw new Error('Campo de guardado inválido');
      return value;
    });
  } catch {
    throw new Error('El archivo de partida contiene JSON incompatible.');
  }
  if (envelope?.format !== FORMAT || envelope.fileVersion !== 1 || !snapshotValid(envelope.data)) {
    throw new Error('El archivo no corresponde a una partida compatible de Ciencie Revolution.');
  }
  return envelope;
}

export class SaveService {
  constructor({ indexedDB = globalThis.indexedDB, storage } = {}) {
    this.indexedDB = indexedDB;
    if (storage !== undefined) this.storage = storage;
    else {
      try { this.storage = globalThis.localStorage; } catch { this.storage = null; }
    }
    this.connection = null;
    this.memory = new Map();
  }

  db() {
    if (this.connection) return this.connection;
    if (!this.indexedDB) return Promise.resolve(null);
    this.connection = new Promise(resolve => {
      let request;
      try { request = this.indexedDB.open(DATABASE, 1); } catch { resolve(null); return; }
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(COLONIES)) db.createObjectStore(COLONIES, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(METADATA)) db.createObjectStore(METADATA, { keyPath: 'id' });
      };
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          this.connection = null;
        };
        resolve(db);
      };
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    });
    return this.connection;
  }

  fallback() {
    if (!this.storage) return [...this.memory.values()].map(copy);
    try {
      const entries = JSON.parse(this.storage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(entries) ? entries.filter(record => typeof record?.id === 'string' && snapshotValid(record.data)) : [];
    } catch {
      return [];
    }
  }

  async list() {
    const db = await this.db();
    const slots = db
      ? await transaction(db, [METADATA], 'readonly', tx => requestResult(tx.objectStore(METADATA).getAll()))
      : this.fallback().map(metadata);
    return slots.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.name.localeCompare(b.name, 'es'));
  }

  async get(id) {
    const db = await this.db();
    const record = db
      ? await transaction(db, [COLONIES], 'readonly', tx => requestResult(tx.objectStore(COLONIES).get(id)))
      : this.fallback().find(record => record.id === id);
    if (!record || !snapshotValid(record.data)) throw new Error('La partida seleccionada no está disponible.');
    return record;
  }

  async save(name, data, id = generatedId()) {
    if (!snapshotValid(data)) throw new Error('La partida contiene datos incompatibles.');
    const record = {
      id: String(id), name: nameOf(name), mode: modeOf(data), seed: data.seed,
      day: 1 + Math.floor(data.hours / 24), updatedAt: new Date().toISOString(), data: copy(data),
    };
    const db = await this.db();
    if (db) {
      await transaction(db, [COLONIES, METADATA], 'readwrite', tx =>
        Promise.all([requestResult(tx.objectStore(COLONIES).put(record)), requestResult(tx.objectStore(METADATA).put(metadata(record)))]));
    } else if (this.storage) {
      const entries = this.fallback().filter(entry => entry.id !== record.id);
      this.storage.setItem(STORAGE_KEY, JSON.stringify([...entries, record]));
    } else this.memory.set(record.id, record);
    return metadata(record);
  }

  async remove(id) {
    const db = await this.db();
    if (db) {
      await transaction(db, [COLONIES, METADATA], 'readwrite', tx =>
        Promise.all([requestResult(tx.objectStore(COLONIES).delete(id)), requestResult(tx.objectStore(METADATA).delete(id))]));
    } else if (this.storage) {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.fallback().filter(record => record.id !== id)));
    } else this.memory.delete(id);
  }

  async export(id) {
    const slot = await this.get(id);
    return JSON.stringify({ format: FORMAT, fileVersion: 1, name: slot.name, updatedAt: slot.updatedAt, data: slot.data });
  }

  async import(text) {
    const envelope = parseFile(text);
    return this.save(envelope.name, envelope.data);
  }
}

export const autosaveId = mode => mode === 'creative' ? 'automatica-creativo' : 'automatica-colonia';
