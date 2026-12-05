// Loads every family file so that its tiles and icons are registered, and gives the engine one door to them.
import './ground';
import './stone';
import './wood';
import './made';
import './far';
import './gear';
import './things';

export { ICONS, TILES, decode, decodeIcon, decodeTile, mapErrors, type Decoded, type TileDef } from './map';
