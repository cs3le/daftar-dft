# Daftar DFT  ·  دفتر الحسابات

**[Open the browser tool](https://daftar-dft.zestybaron256.chatgpt.site/)** · [العربية](#العربية) · [Report a parsing issue](https://github.com/cs3le/daftar-dft/issues) · [MIT license](LICENSE)

Compare Gaussian text outputs in a browser or a terminal. A row represents one detected job. Select its file name to see the exact line numbers behind the energies. The same JavaScript parser powers both interfaces.

The project is designed for students and researchers who need to check a batch of calculations before copying values into a spreadsheet. The interface supports English and Arabic, including right-to-left layout and left-to-right numbers.

## Try it in a minute

1. Open the [live tool](https://daftar-dft.zestybaron256.chatgpt.site/) or download this repository as a ZIP, extract it, and open `index.html` beside `daftar.js`. No package installation or account is needed.
2. Select **Needs review**. The synthetic example shows a negative vibration and a failed job. Select a filename to inspect the warning and source lines.
3. Choose one or more UTF-8 `.log`, `.out` or `.txt` files, up to 40 MiB each in the browser. Each batch replaces the previous table. **Download sample log** provides a three-job input for testing.
4. Choose **All jobs** for the complete batch before exporting CSV or JSON. Export respects the current filter. A dash in the table is a missing value. In the exports it is an empty CSV field or JSON null.

The parser reads files locally. It has no telemetry, upload endpoint or external dependencies. For confidential data, use the downloaded version offline. Exported files contain the input filenames and numerical results. Check those before sharing.

## Command line

Use Node.js 20 or later in the repository directory.

```sh
node daftar.js run1.log run2.out > results.csv
node daftar.js --json run1.log > results.json
node --test daftar.test.cjs
```

The CLI processes named inputs in order. It writes diagnostics to standard error and exits with status 1 on an unreadable or unrecognized input. It still writes rows for the other files. A failed calculation is a recognized record with its own status. Inspect the warnings even after a successful command.

## Reproducible check

Save this synthetic text as `example.log` and open it in Daftar.

```text
 SCF Done: E(RB3LYP) = -120.3400 A.U. after 11 cycles
 Alpha  occ. eigenvalues -- -0.45 -0.21
 Alpha virt. eigenvalues -- -0.11 0.20
 Normal termination of Gaussian 16
```

The expected HOMO is −0.21 Eₕ on line 2, and the LUMO is −0.11 Eₕ on line 3. Their difference is 0.10 Eₕ or approximately **2.7211 eV**. Gibbs energy, temperature, β orbitals and frequencies remain unavailable.

## Interpretation and limits

| Field | Rule |
| --- | --- |
| SCF | Last readable context starting at `SCF Done` in each detected job. A malformed final energy stays blank. Post-SCF correlated energies are outside the scope. |
| G and temperature | Printed sum of electronic and thermal free energies in Eₕ, and temperature in K when present. Do not interpret G as a reaction free energy. |
| α and β gaps | For each available spin, subtract the last occupied value from the first virtual value in the printed orbital block. Multiply by 27.211386245981 eV/Eₕ. No spin averaging. |
| Vibrations | Count printed negative frequencies. Check the modes and convergence manually. The detail line points to the start of the frequency rows. |
| Job status | Normal, error or incomplete according to recognized termination markers. Incomplete or failed records are provisional. |
| Source lines | One-based positions in the original input file. Exported numbers use JavaScript numeric precision. The interface rounds the displayed values. |

A new SCF record clears prior orbitals and thermal fields. Supported boundaries include common Link1 text and termination markers. Some linked jobs reuse results from checkpoints without reprinting the SCF or orbitals. Verify these manually. Check whether calculation methods, basis sets and thermodynamic conditions are comparable. An orbital energy difference alone does not establish a bulk material band gap.

The test suite uses synthetic excerpts. Validation across full real-world output variants is ongoing. Check original files before using results in research. This independent project has no affiliation with Gaussian, Inc.

## Maintenance and contributions

Primary maintainer: [@cs3le](https://github.com/cs3le). The initial implementation was developed with AI assistance. The maintainer reviews reports, proposed patches and releases.

For a parsing problem, open an issue with a **minimal synthetic excerpt**, the expected values and line numbers, actual output, and browser or Node version. Do not attach private logs, molecular coordinates or unpublished research. For a code change, include a regression test and run `node --test daftar.test.cjs`. Keep parsing behavior identical in the browser and CLI.

## References

- [NIST 2022 CODATA energy conversion factors](https://physics.nist.gov/cuu/pdf/factors_2022.pdf)
- [Gaussian thermochemistry output](https://gaussian.com/wp-content/uploads/dl/thermo.pdf)
- [Gaussian output examples and molecular orbital energies](https://mezeim01.dmz.hpc.mssm.edu/molmod_course/gauss_tut.html)

## العربية

**[افتح دفتر الحسابات](https://daftar-dft.zestybaron256.chatgpt.site/)** ثم اختر «العربية» من أعلى الصفحة. تشتغل الأداة محلياً من دون رفع ملفات الحساب إلى خادم. تقدر أيضاً تنزّل المشروع وتفتح ملف `index.html` بعد فك الضغط مع إبقاء `daftar.js` بجانبه.

- اختر ملفات Gaussian بصيغة نصية. كل دفعة تحل محل الجدول السابق. الأمثلة المرفقة افتراضية.
- اضغط اسم الملف حتى تظهر طاقات المدارات وأرقام السطور. يفصل البرنامج بين قناتي ألفا وبيتا.
- اختر «تحتاج مراجعة» لفحص الحسابات المتوقفة أو الترددات السالبة، وارجع إلى «كل الحسابات» قبل تصدير الجدول الكامل.
- تعني الشرطة أن القيمة غير متاحة. راجع الملف الأصلي قبل اعتماد أي قيمة في بحثك.
- للإبلاغ عن مشكلة، أرفق مثالاً مصطنعاً صغيراً مع النتيجة المتوقعة من دون إرسال بيانات بحثك.

## License

MIT. See [LICENSE](LICENSE).
