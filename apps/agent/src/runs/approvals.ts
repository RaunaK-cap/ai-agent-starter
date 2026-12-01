// Human in the loop.
// A tool marked `needsApproval` makes the SDK stop the run. We park it here as a Promise
// and resolve it when someone clicks Approve or Reject on the dashboard.

const pending = new Map<string, (approved: boolean) => void>(); // `${runId}:${approvalId}` -> resolve

export function waitForApproval(runId: string, approvalId: string): Promise<boolean> {
  return new Promise((resolve) => pending.set(`${runId}:${approvalId}`, resolve));
}

// Returns false if nothing was waiting for this approval.
export function resolveApproval(runId: string, approvalId: string, approved: boolean): boolean {
  const key = `${runId}:${approvalId}`;
  const resolve = pending.get(key);
  if (!resolve) return false;
  pending.delete(key);
  resolve(approved);
  return true;
}
