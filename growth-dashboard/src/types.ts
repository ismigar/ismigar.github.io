export interface JourneyStep {
  id: string;
  value: number | null;
}

export interface TimelinePoint {
  date: string;
  redirects: number;
  repositoryViews: number;
  releaseViews: number;
  downloads: number;
  stars: number;
  issues: number;
  pullRequests: number;
  sponsors: number;
}

export interface Usage {
  today: string;
  history: {date: string; count: number}[];
  daily: number;
  weekly: number;
  active: number;
  recurring: number;
  updates: number;
  starts: number;
  eligible: number;
  retained: number;
  windows: number;
  macos: number;
  linux: number;
}

export interface DashboardData {
  usage?: Usage;
  range: { from: string; to: string; previousFrom: string; previousTo: string };
  journey: JourneyStep[];
  timeline: TimelinePoint[];
  comparison: Record<string, number>;
  downloads: {
    installerIntervals?: Array<{from: string; to: string; count: number; included: boolean}>;
    totalAssetDownloads: number;
    newAssetDownloadsInPeriod: number;
    installerDownloads: number;
    newInstallerDownloadsInPeriod: number;
    downloadIntentClicks: number;
    installerLinkClicks: number;
    connectorDownloads: number;
    updaterDownloads: number;
    otherDownloads: number;
    byVersion: Array<{ label: string; value: number }>;
    byInstallerPlatform: Array<{ label: string; value: number }>;
    byAsset: Array<{ label: string; value: number }>;
  };
  community: Record<string, number>;
  alternativeToDate?: string | null;
  alternativeTo: Record<string, number>;
  sponsors: Record<string, number>;
  sources: Array<{
    id: string;
    label: string;
    status: string;
    lastSuccessAt: string | null;
    message: string;
  }>;
  generatedAt: string;
}
