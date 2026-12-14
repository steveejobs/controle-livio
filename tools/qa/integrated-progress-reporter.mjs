import { basename } from 'node:path';

// The journal contains source locations and results, never titles, request bodies,
// tokens, error messages, fixture data, or screenshots.
export default class IntegratedProgressReporter {
  onTestBegin(test) {
    const file = basename(test.location.file);
    process.stdout.write('\nLIVIO_QA_TEST START ' + file + ':' + test.location.line + '\n');
  }

  onTestEnd(test, result) {
    const file = basename(test.location.file);
    process.stdout.write(
      '\nLIVIO_QA_TEST END ' +
        file +
        ':' +
        test.location.line +
        ' ' +
        result.status +
        ' ' +
        Math.max(0, Math.round(result.duration)) +
        '\n',
    );
  }
}
