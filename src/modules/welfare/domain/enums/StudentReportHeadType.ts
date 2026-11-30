export enum StudentReportHeadType {
  WELCOME_CALL = 'Welcome Call',
  SERVICE_CALL = 'Service Call',
  MODULE_WISE_REVIEW = 'Module Wise Review',
}

export const CANONICAL_REPORT_HEADS: readonly StudentReportHeadType[] = [
  StudentReportHeadType.WELCOME_CALL,
  StudentReportHeadType.SERVICE_CALL,
  StudentReportHeadType.MODULE_WISE_REVIEW,
];

const REPORT_HEAD_ALIASES: Record<string, StudentReportHeadType> = {
  'welcome call': StudentReportHeadType.WELCOME_CALL,
  'welcome calls': StudentReportHeadType.WELCOME_CALL,
  'service call': StudentReportHeadType.SERVICE_CALL,
  'service calls': StudentReportHeadType.SERVICE_CALL,
  'module wise review': StudentReportHeadType.MODULE_WISE_REVIEW,
  'module wise reviews': StudentReportHeadType.MODULE_WISE_REVIEW,
};

export function normalizeReportHeadName(input: string): StudentReportHeadType | null {
  const normalized = input
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ');
  return REPORT_HEAD_ALIASES[normalized] ?? null;
}

