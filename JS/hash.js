// hash.js — SHA-256 da senha e id da conta, também fora de HTTPS/localhost
window.ReaderisoHash = (() => {
  "use strict";
  const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");

  // Usado só quando o navegador não libera crypto.subtle (ex.: http://192.168.x.x)
  function sha256(dados) {
    const primos = [];
    for (let n = 2; primos.length < 64; n++) if (primos.every(p => n % p)) primos.push(n);
    const frac = x => ((x % 1) * 2 ** 32) >>> 0;
    const K = primos.map(p => frac(Math.cbrt(p)));
    const H = primos.slice(0, 8).map(p => frac(Math.sqrt(p)));
    const bytes = new Uint8Array((((dados.length + 8) >> 6) + 1) * 64);
    bytes.set(dados);
    bytes[dados.length] = 0x80;
    const visao = new DataView(bytes.buffer);
    visao.setUint32(bytes.length - 8, Math.floor(dados.length / 2 ** 29));
    visao.setUint32(bytes.length - 4, (dados.length * 8) >>> 0);
    const gira = (x, n) => (x >>> n) | (x << (32 - n));
    for (let bloco = 0; bloco < bytes.length; bloco += 64) {
      const w = [];
      for (let i = 0; i < 64; i++) {
        w[i] = i < 16 ? visao.getUint32(bloco + i * 4) :
          (w[i - 16] + w[i - 7] +
            (gira(w[i - 15], 7) ^ gira(w[i - 15], 18) ^ (w[i - 15] >>> 3)) +
            (gira(w[i - 2], 17) ^ gira(w[i - 2], 19) ^ (w[i - 2] >>> 10))) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (gira(e, 6) ^ gira(e, 11) ^ gira(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0;
        const t2 = ((gira(a, 2) ^ gira(a, 13) ^ gira(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
        [a, b, c, d, e, f, g, h] = [(t1 + t2) >>> 0, a, b, c, (d + t1) >>> 0, e, f, g];
      }
      [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) >>> 0; });
    }
    return H.map(v => v.toString(16).padStart(8, "0")).join("");
  }

  async function senha(texto) {
    const dados = new TextEncoder().encode(texto);
    if (!window.crypto?.subtle) return sha256(dados);
    return hex(new Uint8Array(await window.crypto.subtle.digest("SHA-256", dados)));
  }

  const novoId = () => window.crypto?.randomUUID?.() ??
    hex(window.crypto.getRandomValues(new Uint8Array(16)));

  return { senha, novoId };
})();
