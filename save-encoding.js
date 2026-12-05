/* Lossless UTF-16 on-device encoding. Old plain-JSON saves are still readable. */
const WTSAVE_PREFIX='WT-LZ1:';
function wtSavePacked(raw){return typeof raw==='string'&&raw.startsWith(WTSAVE_PREFIX);}
function wtSaveDecode(raw){
 if(!wtSavePacked(raw))return raw;
 if(typeof LZString==='undefined')throw Error('Save decoder did not load');
 const json=LZString.decompressFromUTF16(raw.slice(WTSAVE_PREFIX.length));
 if(!json)throw Error('Compressed save is unreadable');
 return json;
}
function wtSaveEncode(raw){
 return wtSavePacked(raw)?raw:WTSAVE_PREFIX+LZString.compressToUTF16(raw);
}
