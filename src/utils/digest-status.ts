// Whether the Digest's scheduled publishing is switched on, read from the workflow that runs it
// (.github/workflows/pipeline.yml). Publishing is paused by commenting out its `schedule:` key, so
// the wording on the site follows the real state with no second switch to remember.
import publishingWorkflow from '../../.github/workflows/pipeline.yml?raw';

export const digestPaused = !/^ {2}schedule:[ \t]*(?:#.*)?$/m.test(publishingWorkflow);
export const digestLine = digestPaused ? 'Automated articles. Publishing is paused.' : 'Automated articles, published daily.';
