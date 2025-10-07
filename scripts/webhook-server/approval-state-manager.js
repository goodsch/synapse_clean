/**
 * Approval State Manager
 *
 * Manages pending approval requests with timeout handling and state persistence.
 */

class ApprovalStateManager {
  constructor(defaultTimeout = 60000) {
    this.pendingApprovals = new Map();
    this.approvalHistory = [];
    this.defaultTimeout = defaultTimeout;
    this.timeoutHandlers = new Map();
  }

  /**
   * Register a new approval request
   * @param {string} approvalId - Unique approval identifier
   * @param {Object} metadata - Additional context (task, user, etc.)
   * @param {number} timeout - Timeout in milliseconds
   * @returns {Object} Approval request object
   */
  registerApproval(approvalId, metadata = {}, timeout = null) {
    const timeoutMs = timeout || this.defaultTimeout;
    const approval = {
      id: approvalId,
      metadata,
      status: 'pending',
      createdAt: Date.now(),
      expiresAt: Date.now() + timeoutMs,
      timeout: timeoutMs
    };

    this.pendingApprovals.set(approvalId, approval);

    // Set timeout handler
    const timeoutHandler = setTimeout(() => {
      this.handleTimeout(approvalId);
    }, timeoutMs);

    this.timeoutHandlers.set(approvalId, timeoutHandler);

    return approval;
  }

  /**
   * Record an approval decision
   * @param {string} approvalId - Approval identifier
   * @param {string} decision - 'approved' or 'denied'
   * @param {string} userId - User who made the decision
   * @returns {Object|null} Updated approval object or null if not found
   */
  recordDecision(approvalId, decision, userId = null) {
    const approval = this.pendingApprovals.get(approvalId);

    if (!approval) {
      console.warn(`Approval ${approvalId} not found`);
      return null;
    }

    // Clear timeout
    const timeoutHandler = this.timeoutHandlers.get(approvalId);
    if (timeoutHandler) {
      clearTimeout(timeoutHandler);
      this.timeoutHandlers.delete(approvalId);
    }

    // Update approval
    approval.status = decision;
    approval.decidedAt = Date.now();
    approval.decidedBy = userId;
    approval.duration = approval.decidedAt - approval.createdAt;

    // Move to history
    this.approvalHistory.push({ ...approval });
    this.pendingApprovals.delete(approvalId);

    return approval;
  }

  /**
   * Handle approval timeout (auto-deny)
   * @param {string} approvalId - Approval identifier
   */
  handleTimeout(approvalId) {
    const approval = this.pendingApprovals.get(approvalId);

    if (!approval) {
      return;
    }

    console.log(`Approval ${approvalId} timed out - auto-denying`);

    approval.status = 'timeout';
    approval.decidedAt = Date.now();
    approval.decidedBy = 'system';
    approval.duration = approval.decidedAt - approval.createdAt;

    // Move to history
    this.approvalHistory.push({ ...approval });
    this.pendingApprovals.delete(approvalId);
    this.timeoutHandlers.delete(approvalId);
  }

  /**
   * Get pending approval by ID
   * @param {string} approvalId - Approval identifier
   * @returns {Object|null} Approval object or null
   */
  getApproval(approvalId) {
    return this.pendingApprovals.get(approvalId) || null;
  }

  /**
   * Check if approval is pending
   * @param {string} approvalId - Approval identifier
   * @returns {boolean}
   */
  isPending(approvalId) {
    return this.pendingApprovals.has(approvalId);
  }

  /**
   * Get all pending approvals
   * @returns {Array} Array of pending approval objects
   */
  getPendingApprovals() {
    return Array.from(this.pendingApprovals.values());
  }

  /**
   * Get approval history
   * @param {number} limit - Maximum number of entries to return
   * @returns {Array} Array of historical approval objects
   */
  getHistory(limit = 100) {
    return this.approvalHistory.slice(-limit);
  }

  /**
   * Get statistics about approvals
   * @returns {Object} Statistics object
   */
  getStats() {
    const total = this.approvalHistory.length;
    const approved = this.approvalHistory.filter(a => a.status === 'approved').length;
    const denied = this.approvalHistory.filter(a => a.status === 'denied').length;
    const timedOut = this.approvalHistory.filter(a => a.status === 'timeout').length;

    const avgDuration = total > 0
      ? this.approvalHistory.reduce((sum, a) => sum + a.duration, 0) / total
      : 0;

    return {
      total,
      pending: this.pendingApprovals.size,
      approved,
      denied,
      timedOut,
      approvalRate: total > 0 ? (approved / total * 100).toFixed(1) : 0,
      avgResponseTime: Math.round(avgDuration / 1000) // seconds
    };
  }

  /**
   * Clear all pending approvals (use with caution)
   */
  clearPending() {
    // Clear all timeouts
    for (const handler of this.timeoutHandlers.values()) {
      clearTimeout(handler);
    }

    this.timeoutHandlers.clear();
    this.pendingApprovals.clear();
  }

  /**
   * Cleanup old history entries
   * @param {number} maxAge - Maximum age in milliseconds
   */
  cleanupHistory(maxAge = 24 * 60 * 60 * 1000) { // Default: 24 hours
    const cutoff = Date.now() - maxAge;
    this.approvalHistory = this.approvalHistory.filter(
      approval => approval.decidedAt > cutoff
    );
  }
}

module.exports = ApprovalStateManager;
