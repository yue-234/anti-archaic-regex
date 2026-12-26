/**
 * 工具脚本与酒馆助手自动化单元测试与端到端集成测试总入口（零外部测试框架依赖）
 * 运行全部：node test-scripts.js
 * 按分片或关键字筛选：node test-scripts.js 04  或  node tests/04-helper-updater-config.test.js
 */

const { runSuiteList } = require('./tests/helpers');

const SUITES = [
  { id: '01-tools-and-studio.test.js', register: require('./tests/01-tools-and-studio.test.js') },
  { id: '02-helper-core.test.js', register: require('./tests/02-helper-core.test.js') },
  { id: '03-helper-mvu-variables.test.js', register: require('./tests/03-helper-mvu-variables.test.js') },
  { id: '04-helper-updater-config.test.js', register: require('./tests/04-helper-updater-config.test.js') },
  { id: '05-helper-two-step-and-ai.test.js', register: require('./tests/05-helper-two-step-and-ai.test.js') },
  { id: '06-helper-dev4-and-schemes.test.js', register: require('./tests/06-helper-dev4-and-schemes.test.js') },
];

const rawFilterArg = String(process.argv[2] || '').trim().toLowerCase();
const suiteFilterArg = rawFilterArg.replace(/^(?:\.[\\/])?tests[\\/]/, '');
const matchedSuites = suiteFilterArg
  ? SUITES.filter(s => s.id.toLowerCase().includes(suiteFilterArg))
  : SUITES;

if (matchedSuites.length > 0) {
  runSuiteList(matchedSuites.map(s => s.register));
} else {
  // 若参数未命中分片文件名，则按单条测试标题过滤
  runSuiteList(SUITES.map(s => s.register), rawFilterArg);
}
