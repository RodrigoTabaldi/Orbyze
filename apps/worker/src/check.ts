import { runWorkerDiagnostic } from './index';

function main(): void {
  const report = runWorkerDiagnostic();
  console.log(JSON.stringify(report));
}

main();
