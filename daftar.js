/* Daftar DFT 1.0.0 | MIT | Browser parser and Node.js command-line interface */
'use strict';
const Daftar = (() => {
  const EH_EV = 27.211386245981; // NIST, 2022 CODATA
  const decimal = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[DdEe][+-]?\d+)?$/;
  function numeric(s) {
    if (!decimal.test(s)) return null;
    const n = Number(s.replace(/[Dd]/, 'E'));
    return Number.isFinite(n) ? n : null;
  }

  // Each marker starts a fresh result context. Never reuse an earlier SCF's
  // orbitals in a later cycle, or an earlier job's thermal correction.
  function parse(text, file = 'input.log') {
    let row, ended, seen, census, phase;
    const jobs = [];
    function fresh() {
      row = {file, job:jobs.length+1, status:'incomplete', method:null,
        scf:null, gibbs:null, temperature:null, frequencies:0, negative:null,
        alpha:null, beta:null, lines:{}, warnings:[]};
      phase = ''; census = {}; ended = false;
    }
    function warn(reason) {
      if (!row.warnings.includes(reason)) row.warnings.push(reason);
    }
    function spin(key) {
      const data = census[key];
      if (!data) return null;
      const {homo, lumo} = data;
      if (data.bad || homo == null || lumo == null) {
        warn('orbitals'); return null;
      }
      if (lumo < homo) warn('inverted');
      return {homo, lumo, gap:(lumo-homo)*EH_EV};
    }
    function finish() {
      if (!seen) return;
      if (row.scf == null) warn('noSCF');
      row.alpha = spin('alpha');
      row.beta = spin('beta');
      if (row.beta && !row.alpha || /^U/i.test(row.method || '') && row.alpha && !row.beta) warn('orbitals');
      if (row.negative > 0) warn('negative');
      if (row.status !== 'normal') warn(row.status);
      jobs.push(row);
      seen = false;
      fresh();
    }
    fresh();
    let lineNo = 0;
    for (const match of text.matchAll(/[^\r\n]*(?:\r\n|\r|\n|$)/g)) {
      const s = match[0].trim();
      ++lineNo;
      if (!s) continue;
      if (/^(?:--+\s*Link1\s*--+|Link1:\s+Proceeding to internal job step|Entering Gaussian System\b)/i.test(s)) {
        finish(); seen = true; continue;
      }
      if (/^SCF Done\s*:/i.test(s)) {
        if (ended) finish();
        fresh(); seen = true;
        row.lines.scf = lineNo;
        const m = s.match(/^SCF Done\s*:\s*E\(([^)]+)\)\s*=\s*(\S+)/i);
        if (m) {
          row.method = m[1].trim();
          row.scf = numeric(m[2]);
        }
        continue;
      }
      if (/^(Normal termination of Gaussian|Error termination\b)/i.test(s)) {
        if (ended && row.status === 'error' && /^Error/i.test(s)) continue;
        if (ended) finish();
        seen = ended = true;
        row.status = /^Normal/i.test(s) ? 'normal' : 'error';
        row.lines.end = lineNo;
        continue;
      }
      if (!seen || ended) continue;
      const orb = s.match(/^(Alpha|Beta)\s+(occ|virt)\.\s+eigenvalues\s*--\s*(.*)$/i);
      if (orb) {
        const key = orb[1].toLowerCase(), occ = orb[2].toLowerCase() === 'occ';
        if (occ && (census[key]?.startedVirtual || (key === 'alpha' && phase === 'beta'))) {
          census = {}; // a new population analysis
          for (const k of ['alphaH','alphaL','betaH','betaL']) delete row.lines[k];
        }
        phase = key;
        const data = census[key] ??= {};
        const values = orb[3].trim().split(/\s+/).map(numeric);
        if (values.includes(null)) data.bad = true;
        if (occ) {
          data.homo = values.at(-1);
          row.lines[key+'H'] = lineNo;
        } else if (!data.startedVirtual) {
          data.startedVirtual = true;
          data.lumo = values[0];
          row.lines[key+'L'] = lineNo;
        }
        continue;
      }
      if (/^Harmonic frequencies\b/i.test(s)) {
        row.frequencies = 0; row.negative = null;
        delete row.lines.modes;
      }
      const freq = s.match(/^Frequencies\s+--\s*(.*)$/i);
      if (freq) {
        const numbers = freq[1].split(/\s+/).map(numeric);
        if (numbers.includes(null)) warn('modes');
        const valid = numbers.filter(v => v != null);
        if (valid.length) {
          row.frequencies += valid.length;
          row.negative = (row.negative ?? 0) + valid.filter(v => v < 0).length;
          row.lines.modes ??= lineNo;
        }
      }
      const t = s.match(/^Temperature\s+(\S+)\s+Kelvin\b/i);
      if (t) {
        row.temperature = numeric(t[1]); row.lines.temperature = lineNo;
        row.gibbs = null; delete row.lines.gibbs;
      }
      const g = s.match(/^Sum of electronic and thermal Free Energies\s*=\s*(\S+)/i);
      if (g) {
        row.gibbs = numeric(g[1]); row.lines.gibbs = lineNo;
        if (row.gibbs == null) warn('thermal');
      }
    }
    finish();
    return jobs;
  }

  // Quote text and neutralize spreadsheet formulas in untrusted file names.
  function field(value) {
    if (value == null) return '';
    if (typeof value === 'number') return String(value);
    const s = String(value).replace(/[\r\n\t]/g, ' ');
    return '"' + (/^\s*[=+@-]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"';
  }
  function csv(rows) {
    const header = 'file,job,status,warnings,method,scf_Eh,gibbs_Eh,temperature_K,negative_modes,modes_seen,alpha_HOMO_Eh,alpha_LUMO_Eh,alpha_gap_eV,beta_HOMO_Eh,beta_LUMO_Eh,beta_gap_eV,scf_line,gibbs_line,temperature_line,first_frequency_line,alpha_H_line,alpha_L_line,beta_H_line,beta_L_line,termination_line';
    return [header,...rows.map(r => [
      r.file,r.job,r.status,r.warnings.join('|'),r.method,r.scf,r.gibbs,r.temperature,
      r.negative,r.frequencies || null,r.alpha?.homo,r.alpha?.lumo,r.alpha?.gap,
      r.beta?.homo,r.beta?.lumo,r.beta?.gap,r.lines.scf,r.lines.gibbs,r.lines.temperature,
      r.lines.modes,r.lines.alphaH,r.lines.alphaL,r.lines.betaH,r.lines.betaL,r.lines.end
    ].map(field).join(','))].join('\r\n') + '\r\n';
  }
  return {parse,csv,EH_EV};
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Daftar;
  if (require.main === module) {
    const fs = require('node:fs'), path = require('node:path');
    const args = process.argv.slice(2), json = args[0] === '--json';
    if (json) args.shift();
    if (!args.length) {
      console.error('Usage: node daftar.js [--json] file.log [more.out ...]');
      process.exitCode = 1;
    } else {
      const results = [];
      for (const name of args) {
        try {
          const jobs = Daftar.parse(fs.readFileSync(name,'utf8'),path.basename(name));
          if (!jobs.length) throw new Error('No recognized Gaussian job');
          results.push(...jobs);
        } catch (e) {
          console.error(name, e.message);
          process.exitCode = 1;
        }
      }
      process.stdout.write(json ? JSON.stringify(results,null,2)+'\n' : Daftar.csv(results));
    }
  }
}
