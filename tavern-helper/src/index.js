// 酒馆助手单文件 ESM 统一入口：保持全部 84 个公开导出与自动初始化行为不变

export {
  SCRIPT_VERSION,
  VERSION_REPO,
  RULE_COUNT,
  CONFIG_SCHEMA,
  RAW_RULES,
  DEFAULT_CONFIG
} from './constants.js';
export {
  parseRulePattern,
  filterCustomRules,
  createTwoStepController,
  normalizeConfig,
  getCustomScheme,
  iterCustomRules,
  mutateCustomRuleById,
  appendCustomRuleToScheme,
  addCustomScheme,
  renameCustomScheme,
  removeCustomScheme,
  setCustomSchemeEnabled,
  useOnlyCustomScheme,
  exportSchemeData,
  moveCustomRulesToScheme,
  applyBuiltinOverrideWithHistory,
  restoreBuiltinWithHistory,
  revertBuiltinToHistory
} from './config.js';
export {
  exportConfigData,
  describeRuleHuman,
  describeRuleDiffHuman,
  previewImportConfigData,
  importConfigData
} from './import-export.js';
export {
  applyAntiArchaic,
  sanitizeVariableTree,
  sanitizeVariableTreeInPlace,
  sanitizeJsonPatchBlocksInMessage
} from './engine.js';
export {
  buildInlineDiffSegments
} from './diff.js';
export {
  scanSuspectsInText,
  buildContextualNewRuleSuggestions,
  analyzeMistakeDiff,
  extractAiRuleGroupMeta,
  groupCustomRulesForDisplay
} from './mistake-analyzer.js';
export {
  getDefaultScannerPromptItems,
  normalizeScannerPromptItems,
  isDefaultScannerPromptItems,
  loadScannerPromptItems,
  saveScannerPromptItems,
  resetScannerPromptItems,
  exportScannerPromptsData,
  importScannerPromptsData,
  compileAiScanMessages,
  normalizeScannerSettings,
  loadScannerSettings,
  saveScannerSettings,
  clearScannerSettings,
  normalizeOpenAiUrls,
  parseOpenAiModelsResponse,
  fetchOpenAiModels
} from './ai-config.js';
export {
  prepareTextForAiScan,
  prepareCleanedTextForAiScan,
  buildAiScanMessages,
  formatManualScanPrompt,
  parseAndValidateAiScanCandidates,
  normalizePatrolPool,
  loadPatrolPool,
  savePatrolPool,
  clearPatrolPool,
  canTogglePatrolPoolItemMode,
  mergeCandidatesIntoPatrolPool,
  togglePatrolPoolItemMode,
  updatePatrolPoolItemReplace,
  promotePatrolPoolItems,
  applyScannedCandidatesToConfig,
  requestAiArchaicScan
} from './ai-scanner.js';
export {
  extractJsDelivrHost,
  buildCdnCandidateUrls,
  parseSemver,
  compareSemver,
  selectLatestTag,
  pickPersistableModuleUrl,
  rewriteScriptImportContent,
  rewriteAntiArchaicInScriptTrees,
  diffRemoteBaseline,
  validateHotReloadSource,
  evaluateUpdateState,
  checkForUpdates
} from './updater.js';
import { initTavernHelper } from './runtime.js';
export { initTavernHelper };

// 浏览器 / 酒馆助手加载时自动初始化；Node 环境下无酒馆助手全局对象则静默跳过，仅导出纯函数
initTavernHelper();
