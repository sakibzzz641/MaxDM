import { browser } from 'wxt/browser';

export type StreamJobState = 'queued' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';

export interface StreamJob {
  id: string;
  streamId: string;
  variantId: number;
  playlistUrl: string;
  state: StreamJobState;
  segmentsDone: number;
  segmentsTotal: number;
  bytesDone: number;
  speed: number;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

const STORAGE_KEY = 'maxdm:streamJobs';

export async function loadJobs(): Promise<StreamJob[]> {
  try {
    const res = await (browser as any).storage.local.get(STORAGE_KEY);
    return (res?.[STORAGE_KEY] as StreamJob[]) || [];
  } catch {
    return [];
  }
}

export async function saveJobs(jobs: StreamJob[]): Promise<void> {
  await (browser as any).storage.local.set({ [STORAGE_KEY]: jobs });
}

export async function upsertJob(job: StreamJob): Promise<void> {
  const jobs = await loadJobs();
  const idx = jobs.findIndex(j => j.id === job.id);
  if (idx >= 0) jobs[idx] = job; else jobs.push(job);
  await saveJobs(jobs);
}

export function createJob(streamId: string, variantId: number, playlistUrl: string, segmentsTotal: number): StreamJob {
  const now = Date.now();
  return {
    id: `job:${streamId}:${variantId}:${now}`,
    streamId,
    variantId,
    playlistUrl,
    state: 'queued',
    segmentsDone: 0,
    segmentsTotal,
    bytesDone: 0,
    speed: 0,
    createdAt: now,
    updatedAt: now,
  };
}
