const fs = require('node:fs');
const validator = require('../../../../tmp/phase0/node_modules/gltf-validator');

const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: node validate-glb.cjs input.glb output.json');
validator.validateBytes(new Uint8Array(fs.readFileSync(input)), { uri: input, maxIssues: 200 }).then((report) => {
  fs.writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ input, output, issues: report.issues.numErrors, warnings: report.issues.numWarnings, infos: report.issues.numInfos }));
  if (report.issues.numErrors) process.exitCode = 1;
}).catch((error) => { console.error(error); process.exitCode = 1; });
