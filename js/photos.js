// Photo cutouts for tasks and (when enabled) the v0.3 sandbox.
import { animalSVG } from './art/animals.js';
import { SANDBOX_SKINS, byId } from './roster.js';
import { store } from './storage.js';

export const photosOn = () => store.get('photos', true);
export const cutoutUrl = (id) => `assets/animals/${id}.webp`;
export const cutoutImg = (id) => `<img class="cutout" alt="" draggable="false" src="${cutoutUrl(id)}">`;

export function photoIdFor(name, avoid = []) {
  const skins = SANDBOX_SKINS[name];
  if (!skins || !skins.length) return null;
  const free = skins.filter((id) => avoid.indexOf(id) < 0);
  const pool = free.length ? free : skins;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function animalArt(name, o = {}) {
  if (byId(name)) return cutoutImg(name);
  if (!photosOn()) return animalSVG(name);
  const id = o.photoId || photoIdFor(name, o.avoid || []);
  return id ? cutoutImg(id) : animalSVG(name);
}

export function artForId(id) { return cutoutImg(id); }
