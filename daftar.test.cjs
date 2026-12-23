// Synthetic snippets only. Run with node --test daftar.test.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const {parse,csv,EH_EV} = require('./daftar.js');
const scf = ' SCF Done:  E(RB3LYP) = -1.2034D+02  A.U. after 11 cycles';
const occ = ' Alpha  occ. eigenvalues -- -0.45 -0.21';
const virt = ' Alpha virt. eigenvalues -- -0.11 0.2';
const end = ' Normal termination of Gaussian 16 at 12:00';
const therm = ' Temperature   298.150 Kelvin. Pressure 1.00000 Atm.\n Sum of electronic and thermal Free Energies= -120.12345';
const join = (...parts) => parts.join('\n');
const single = (...parts) => parse(join(...parts))[0];

test('SCF with Fortran exponent and source position',()=>{
  const r=single('title',scf,end);
  assert.equal(r.scf,-120.34); assert.equal(r.lines.scf,2);
  assert.equal(r.method,'RB3LYP'); assert.equal(r.status,'normal');
  assert.equal(r.alpha,null); assert.equal(r.negative,null);
});
test('last occupied and first virtual across wrapping',()=>{
  const r=single(scf,occ,occ.replace('-0.21','-0.15'),virt,virt.replace('-0.11','0.21'),end);
  assert.equal(r.lines.alphaH,3); assert.equal(r.lines.alphaL,4);
  assert.equal(r.alpha.homo,-.15); assert.equal(r.alpha.lumo,-.11);
  assert.ok(Math.abs(r.alpha.gap-1.08845544984)<1e-10);
});
test('independent spin gaps',()=>{
  const r=single(scf.replace('RB','UB'),occ,virt,occ.replace('Alpha','Beta').replace('-0.21','-0.31'),virt.replace('Alpha','Beta'),end);
  assert.ok(Math.abs(r.beta.gap-.20*EH_EV)<1e-12);
  assert.ok(Math.abs(r.alpha.gap-.10*EH_EV)<1e-12);
  assert.deepEqual(r.warnings,[]);
});
test('flags missing spin channel in unrestricted output',()=>{
  assert.ok(single(scf.replace('RB','UB'),occ,virt,end).warnings.includes('orbitals'));
});
test('a fresh SCF discards old orbitals, thermochemistry and modes',()=>{
  const r=single(scf,occ,virt,therm,'Frequencies -- -7.2',scf,end);
  assert.deepEqual([r.alpha,r.gibbs,r.negative,r.temperature],[null,null,null,null]);
  assert.deepEqual(r.lines,{scf:7,end:8});
});
test('independent Link1 jobs',()=>{
  const r=parse(join(scf,therm,'Link1: Proceeding to internal job step number 2.',scf,occ,virt,end),'two.log');
  assert.equal(r.length,2); assert.equal(r[0].status,'incomplete');
  assert.equal(r[1].gibbs,null); assert.equal(r[1].job,2);
  assert.equal(r[1].file,'two.log'); assert.equal(r[1].lines.scf,5);
});
test('normal job followed by a truncated appended job',()=>{
  const r=parse(join(scf,end,scf,occ)); assert.equal(r.length,2);
  assert.deepEqual(r.map(j=>j.status),['normal','incomplete']);
  assert.ok(r[1].warnings.includes('orbitals'));
});
test('repeated error summary yields a single failure',()=>{
  const r=parse(join('Entering Gaussian System','Error termination via Lnk1e',' Error termination request processed'));
  assert.equal(r.length,1);assert.equal(r[0].scf,null);assert.equal(r[0].status,'error');
});
test('thermal total differs from correction',()=>{
  const r=single(scf,'Thermal correction to Gibbs Free Energy= 0.01',therm,end);
  assert.equal(r.temperature,298.15);assert.equal(r.gibbs,-120.12345);
  assert.equal(r.lines.gibbs,4);
});
test('a new temperature without a new total never inherits a total',()=>{
  const r=single(scf,therm,'Temperature 310.0 Kelvin.',end);
  assert.equal(r.temperature,310);assert.equal(r.gibbs,null);
});
test('negative frequencies are counted, absent and zero are distinct',()=>{
  const r=single(scf,'Frequencies -- -100.2 -2.60 10.1','Frequencies -- 10 22 40',end);
  assert.equal(r.negative,2);assert.equal(r.frequencies,6);assert.ok(r.warnings.includes('negative'));
  assert.equal(single(scf,'Frequencies -- 0.3 8.0',end).negative,0);
});
test('explicitly malformed values do not become zeros',()=>{
  const r=single(scf.replace('-1.2034D+02','*******'),occ,virt.replace('-0.11','*****'),end);
  assert.equal(r.scf,null);assert.equal(r.alpha,null);assert.ok(r.warnings.includes('noSCF'));
});
test('repeated orbital analysis replaces both channels',()=>{
  const r=single(scf,occ,virt,occ.replace('Alpha','Beta'),virt.replace('Alpha','Beta'),occ,virt,end);
  assert.equal(r.beta,null);assert.equal(r.lines.betaH,undefined);
});
test('inverted ordering is marked, never silently made positive',()=>{
  const r=single(scf,occ,virt.replace('-0.11','-0.26'),end);
  assert.ok(r.alpha.gap<0); assert.ok(r.warnings.includes('inverted'));
});
test('CRLF and CR line numbering',()=>{
  for(const sep of ['\r\n','\r']) assert.equal(parse([scf,occ,virt,end].join(sep))[0].lines.end,4);
});
test('unrecognized text returns no results',()=>{
  assert.deepEqual(parse('unrelated text\n\n'),[]); assert.deepEqual(parse(''),[]);
});
test('CSV guards filenames and quotes delimiters',()=>{
  const output=csv(parse(join(scf,end),' =x,"y".log'));
  assert.ok(output.includes("\"' =x,\"\"y\"\".log\""));assert.ok(output.includes(',-120.34,'));
  assert.equal(output.split('\r\n').length,3);
});
test('CSV fields stay aligned with line provenance',()=>{
  const [columns,values]=csv([single(scf,occ,virt,end)]).trim().split('\r\n').map(s=>s.split(','));
  assert.equal(columns.length,values.length); assert.equal(values[columns.indexOf('alpha_L_line')],'3');
  assert.equal(values[columns.indexOf('gibbs_Eh')],'');
});
