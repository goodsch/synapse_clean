# Synapse Communication Protocols

## Overview

This document establishes clear communication patterns between human and AI collaborators, ensuring efficient information exchange and coordinated development progress.

## Communication Channels

### **1. Real-Time Coordination**
```bash
# Primary development interface
Claude Code CLI + Agent coordination

# Live monitoring dashboard  
tmux session: synapse-workflow
- Pane 1: Current agent activities
- Pane 2: System performance metrics  
- Pane 3: Recent changes and commits
- Pane 4: Test results and quality status
```

### **2. Persistent Memory Systems**
```javascript
// Claude-Flow memory namespaces
synapse/decisions/     // Strategic decisions and architectural choices
synapse/progress/      // Development milestones and completion status
synapse/feedback/      // Human input, preferences, and direction changes
synapse/blockers/      // Issues requiring human intervention or approval
synapse/patterns/      // Learned collaboration patterns and preferences
```

### **3. Documentation Trail**
```
docs/status/           // Daily and weekly progress summaries
docs/adr/             // Architecture Decision Records
docs/meetings/        // Session notes and major discussions
docs/retrospectives/  // Learning and improvement insights
```

## Input Formats

### **Strategic Direction**
Use this format for high-level guidance:

```markdown
## Strategic Input: [Topic]
**Context**: [Background and current situation]
**Objective**: [What we want to achieve]
**Constraints**: [Limitations or requirements]
**Success Criteria**: [How to measure success]
**Timeline**: [Urgency and deadlines]
**Notes**: [Additional considerations]
```

**Example**:
```markdown
## Strategic Input: User Authentication  
**Context**: Current system has basic auth, need enterprise features
**Objective**: Support SSO, MFA, and role-based permissions
**Constraints**: Must work with existing user data, budget <$500/month
**Success Criteria**: Demo working with Google SSO + role management
**Timeline**: Complete in 3 weeks
**Notes**: Consider future integration with corporate directories
```

### **Feature Requirements**
Use this format for specific functionality:

```markdown
## Feature Request: [Name]
**User Story**: As a [type of user], I want [capability] so that [benefit]
**Priority**: High/Medium/Low
**Complexity**: Simple/Medium/Complex
**Dependencies**: [What must be done first]
**Acceptance Criteria**: 
- [ ] [Specific testable behavior]
- [ ] [Performance requirement]
- [ ] [Integration point]
**Mockups/Examples**: [Links or descriptions]
```

### **Bug Reports**
Use this format for issues:

```markdown
## Issue Report: [Short Description]
**Severity**: Critical/High/Medium/Low
**Steps to Reproduce**:
1. [First step]  
2. [Second step]
3. [What happens]
**Expected Behavior**: [What should happen instead]
**Actual Behavior**: [What actually happens]
**Environment**: [Browser, OS, conditions]
**Additional Context**: [Screenshots, logs, related issues]
```

### **Feedback on Implementation**
Use this format for reviewing AI work:

```markdown
## Implementation Review: [Component/Feature]

### ✅ Approved
- [Specific aspects that meet expectations]
- [Good decisions or implementation choices]  
- [Functionality that works well]

### 🔄 Needs Changes
- **Issue**: [Specific problem]
  **Solution**: [Preferred fix or approach]
  **Priority**: High/Medium/Low

### ❓ Questions
- [Unclear technical decisions]
- [Need clarification on behavior]
- [Concerns about approach]

### 📈 Suggestions
- [Optional improvements]
- [Future enhancement ideas]
- [Performance optimization opportunities]
```

## AI Response Patterns

### **Acknowledgment Format**
When receiving new requirements:

```markdown
## Requirement Analysis: [Topic]

### Understanding
- **Core Objective**: [Restated in AI's words]
- **Key Requirements**: [Bullet list of main needs]
- **Success Metrics**: [How success will be measured]

### Approach
- **Implementation Plan**: [High-level technical approach]
- **Agent Assignment**: [Which specialists will handle what]
- **Timeline Estimate**: [Realistic completion timeframe]

### Questions/Clarifications
- [Any ambiguities that need resolution]
- [Trade-off decisions that require human input]
- [Risk factors that should be considered]

### Next Actions
- [Immediate next steps]
- [When to expect first results]
- [Checkpoints for progress review]
```

### **Progress Updates**
Regular status communications:

```markdown
## Progress Update: [Date/Time]

### Completed ✅
- [Specific accomplishments]
- [Features now working]
- [Tests passing/quality metrics]

### In Progress 🔄  
- [Current work by agent type]
- [Expected completion times]
- [Any challenges encountered]

### Next Up 📅
- [Planned work for next period]
- [Dependencies waiting for completion]
- [Upcoming decision points]

### Blockers 🚨
- [Issues requiring human input]
- [Technical obstacles needing resolution]
- [External dependencies causing delays]

### Metrics 📊
- [Performance numbers]
- [Quality indicators]  
- [Test coverage percentages]
```

## Escalation Procedures

### **Level 1: Technical Questions** (Auto-resolved)
AI agents coordinate among themselves:
- Implementation details and code structure
- Performance optimization approaches
- Testing strategies and coverage
- Documentation updates

### **Level 2: Design Decisions** (Human consultation)
Require human input within 24 hours:
- User interface behavior and interactions
- API design and data structure choices
- Feature prioritization and scope changes
- Integration with external services

### **Level 3: Strategic Issues** (Immediate human decision)
Require immediate human decision:
- Major architecture changes
- Security or privacy implications
- Budget or resource constraints
- Timeline or scope conflicts

## Response Time Expectations

### **From Human**
- **Strategic decisions**: Within 4 hours during working time
- **Design feedback**: Within 24 hours
- **Bug prioritization**: Within 2 hours for critical, 24 hours for others
- **Feature approval**: Within 48 hours

### **From AI Agents**
- **Acknowledgment**: Immediate (within minutes)
- **Analysis complete**: Within 2 hours
- **Initial implementation**: Within 4-8 hours depending on complexity
- **Bug fixes**: Within 1-4 hours depending on severity

## Quality Assurance Communication

### **Code Review Requests**
```markdown
## Code Review: [Component]
**Changes Made**: [Summary of modifications]
**Testing Done**: [What validation was performed]
**Risks**: [Potential issues or concerns]
**Review Focus**: [What specifically to examine]
**Deployment Impact**: [What will change for users]
```

### **Testing Results**
```markdown  
## Test Results: [Test Suite]
**Coverage**: [Percentage and any gaps]
**Performance**: [Response times, resource usage]
**Failures**: [Any failing tests and reasons]
**Regression Risk**: [Likelihood of breaking existing functionality]
**Recommendation**: [Deploy/hold/fix issues first]
```

## Documentation Practices

### **Decision Documentation**
All significant decisions automatically documented in ADRs:
- **Context**: Why the decision was needed
- **Options**: Alternatives considered  
- **Decision**: What was chosen and why
- **Consequences**: Expected impacts and trade-offs

### **Session Summaries**
End-of-session summaries include:
- **Objectives**: What we set out to accomplish
- **Achievements**: What was actually completed
- **Decisions**: Key choices made during session
- **Next Steps**: Priorities for next session
- **Action Items**: Specific follow-up tasks

### **Learning Capture**
Weekly retrospectives document:
- **What Worked**: Successful patterns and approaches
- **What Didn't**: Problems and how they were resolved
- **Insights**: New understanding or better approaches discovered
- **Process Improvements**: Changes to make collaboration more effective

## Emergency Communication

### **Critical Issues** (Immediate notification)
- System down or inaccessible
- Data loss or corruption risk
- Security vulnerability discovered
- External dependency failure

### **Urgent Decisions** (Same-day response needed)
- Blocking technical issues preventing progress
- User-reported critical bugs
- Deadline conflicts requiring priority changes
- Resource constraints affecting deliverables

### **Contact Methods for Emergencies**
- Primary: Direct Claude Code session with urgent priority
- Backup: GitHub issue with "URGENT" label
- Documentation: Emergency procedures in project root

This protocol ensures clear, efficient communication that maximizes development velocity while maintaining quality and alignment with project objectives.