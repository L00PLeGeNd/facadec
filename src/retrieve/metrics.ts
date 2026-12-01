export interface RetrievalTask {
  id: string;
  query: string;
  /** Catalog tool ids that count as correct (any hit is success for recall). */
  relevantToolIds: string[];
}

export interface RetrievalTaskScore {
  taskId: string;
  query: string;
  retrievedIds: string[];
  hit: boolean;
  reciprocalRank: number;
  precisionAtK: number;
  wrongTop1: boolean;
}

export interface RetrievalEvalSummary {
  taskCount: number;
  hitRate: number;
  mrr: number;
  meanPrecisionAtK: number;
  wrongTop1Rate: number;
}

export interface RetrievalEvalReport {
  strategy: string;
  k: number;
  summary: RetrievalEvalSummary;
  tasks: RetrievalTaskScore[];
}

export function scoreRetrievalTask(
  task: RetrievalTask,
  retrievedIds: string[],
  k: number
): RetrievalTaskScore {
  const relevant = new Set(task.relevantToolIds);
  const top = retrievedIds.slice(0, k);
  const hits = top.filter((id) => relevant.has(id));
  const rank = top.findIndex((id) => relevant.has(id));
  const reciprocalRank = rank >= 0 ? 1 / (rank + 1) : 0;
  const precisionAtK = top.length === 0 ? 0 : hits.length / top.length;
  const top1 = top[0];
  const wrongTop1 = Boolean(top1) && !relevant.has(top1);

  return {
    taskId: task.id,
    query: task.query,
    retrievedIds: top,
    hit: hits.length > 0,
    reciprocalRank,
    precisionAtK,
    wrongTop1
  };
}

export function summarizeRetrieval(tasks: RetrievalTaskScore[]): RetrievalEvalSummary {
  const taskCount = tasks.length;
  if (taskCount === 0) {
    return { taskCount: 0, hitRate: 0, mrr: 0, meanPrecisionAtK: 0, wrongTop1Rate: 0 };
  }

  const hitRate = tasks.filter((task) => task.hit).length / taskCount;
  const mrr = tasks.reduce((sum, task) => sum + task.reciprocalRank, 0) / taskCount;
  const meanPrecisionAtK = tasks.reduce((sum, task) => sum + task.precisionAtK, 0) / taskCount;
  const wrongTop1Rate = tasks.filter((task) => task.wrongTop1).length / taskCount;

  return {
    taskCount,
    hitRate,
    mrr,
    meanPrecisionAtK,
    wrongTop1Rate
  };
}

export function evaluateRetrieval(
  strategy: string,
  tasks: RetrievalTask[],
  retrieve: (query: string, k: number) => string[],
  k: number
): RetrievalEvalReport {
  const scored = tasks.map((task) => scoreRetrievalTask(task, retrieve(task.query, k), k));
  return {
    strategy,
    k,
    summary: summarizeRetrieval(scored),
    tasks: scored
  };
}
