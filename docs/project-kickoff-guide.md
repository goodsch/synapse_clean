# Synapse Project Kickoff Guide

## Pre-Development Setup

### **Environment Verification Checklist**
- [ ] Node.js 16+ installed
- [ ] Python 3.11+ available
- [ ] Docker and Docker Compose running
- [ ] Git configured with your credentials
- [ ] Claude Code CLI active and functioning
- [ ] tmux installed for monitoring dashboard

### **Repository Setup**
```bash
# Verify current directory
pwd  # Should be /home/chris/dev/projects/claude/synapse

# Check repository status
git status

# Verify package.json scripts
npm run --silent
```

## Session Initialization

### **Step 1: Start Development Environment**
```bash
# Initialize workflow system
npm run workflow:start

# Start monitoring dashboard (new terminal)
npm run sparc:monitor

# Check system status
npm run workflow:status
```

### **Step 2: Define Session Objectives**
Before each development session, establish:

#### **Primary Goal** (What's the main objective?)
- [ ] Fix infrastructure issues and get system running
- [ ] Implement specific feature or integration
- [ ] Optimize performance or resolve technical debt
- [ ] Prepare for release or deployment

#### **Success Criteria** (How will we know we succeeded?)
- [ ] Specific functionality working
- [ ] Performance metrics achieved  
- [ ] Tests passing and coverage maintained
- [ ] User experience validated

#### **Time Boundary** (How long will we work?)
- [ ] 2-hour focused session
- [ ] Half-day development sprint
- [ ] Full-day intensive development
- [ ] Multi-day milestone push

## Collaboration Session Templates

### **Template 1: Feature Development Session**

#### **Kickoff (10 minutes)**
```markdown
## Session Brief
**Feature**: [Name and description]
**Priority**: High/Medium/Low  
**Estimated Effort**: [Hours/Days]
**Dependencies**: [What needs to be done first]

## Your Requirements
**User Experience**: [How should it work from user perspective]
**Technical Constraints**: [Any specific technical requirements]
**Success Metrics**: [How to measure success]

## Questions for AI Team
1. [Any clarifications needed]
2. [Specific concerns or considerations]
3. [Preferred implementation approach]
```

#### **AI Response Pattern**
```javascript
// Automatic agent spawning based on feature type
Task("Feature Analyst", "Break down requirements and create technical spec", "researcher")
Task("Implementation Lead", "Design architecture and begin development", "coder") 
Task("Quality Engineer", "Create test plan and validation approach", "tester")
Task("Integration Specialist", "Handle system integration points", "system-architect")

// Progress tracking setup
TodoWrite { todos: [
  "Analyze feature requirements and dependencies",
  "Design technical architecture and API contracts", 
  "Implement core feature logic and data flow",
  "Create comprehensive test coverage",
  "Integrate with existing system components",
  "Validate user experience and performance"
]}
```

### **Template 2: Problem-Solving Session**

#### **Problem Definition**
```markdown
## Issue Description
**Problem**: [Clear description of the issue]
**Impact**: [How this affects users/system]
**Context**: [When/how was this discovered]
**Attempted Solutions**: [What's been tried already]

## Analysis Needed  
**Root Cause**: [What investigation is needed]
**Options**: [Are there multiple approaches to consider]
**Constraints**: [Time, resource, or technical limitations]
```

#### **AI Investigation Response**
```javascript
Task("Problem Analyst", "Investigate root cause and document findings", "code-analyzer")
Task("Solution Architect", "Design multiple solution approaches with trade-offs", "system-architect")
Task("Risk Assessor", "Evaluate potential impacts and mitigation strategies", "reviewer")
Task("Implementation Planner", "Create detailed execution plan for chosen solution", "planner")
```

### **Template 3: Optimization Session**

#### **Optimization Target**
```markdown
## Performance Goal
**Current State**: [Baseline metrics]
**Target State**: [Desired performance]  
**Priority Areas**: [Which aspects matter most]
**Constraints**: [What cannot be changed]

## Measurement Plan
**Metrics**: [How will improvement be measured]
**Testing**: [How will changes be validated]
**Rollback**: [How to undo if issues arise]
```

## Mid-Session Interaction Patterns

### **Providing Feedback**
When reviewing AI work in progress:

#### **Positive Feedback Format**
```markdown
## ✅ Working Well
- [Specific aspect that meets expectations]
- [Good decision or implementation choice]
- [Feature behavior that feels right]
```

#### **Change Requests Format**  
```markdown
## 🔄 Needs Adjustment
- [Specific behavior to change]
- [Preferred alternative approach]
- [Rationale for the change]
```

#### **Questions/Clarifications Format**
```markdown
## ❓ Questions
- [Something that needs explanation]
- [Technical decision that seems unclear]
- [User experience concern]
```

### **Direction Changes**
When you want to pivot or adjust approach:

```markdown
## 🎯 New Direction
**Change**: [What should be different]
**Reason**: [Why the change is needed]  
**Priority**: [How important vs current work]
**Impact**: [What else might be affected]
```

## Session Wrap-Up Procedures

### **Review Deliverables**
- [ ] Test implemented features/fixes
- [ ] Review generated documentation
- [ ] Validate performance and quality metrics
- [ ] Check integration with existing system

### **Approve Next Steps**
- [ ] Confirm next session priorities  
- [ ] Approve any automated work to continue
- [ ] Set expectations for overnight/async progress
- [ ] Define success criteria for next checkpoint

### **Generate Session Summary**
```bash
# Automated session wrap-up
npm run workflow:cleanup

# Generate summary report
./scripts/monitor-progress.sh summary

# Update project status  
git add . && git commit -m "Session progress: [brief description]"
```

## Emergency Procedures

### **If System Becomes Unresponsive**
```bash
# Kill workflow processes
npm run workflow:cleanup

# Restart monitoring
tmux kill-session -t synapse-workflow
npm run sparc:monitor

# Check system resources
./scripts/monitor-progress.sh health
```

### **If Development Goes Off Track**
1. **Pause All Agents**: Use workflow cleanup command
2. **Assess Current State**: Review what's been changed
3. **Reset if Needed**: Git reset to last known good state
4. **Restart with Clearer Direction**: Provide more specific requirements

### **If Quality Issues Arise**
```bash
# Run comprehensive quality check
npm run build  # Includes tests and linting

# Check test coverage
npm run test:coverage

# Review recent changes
git log --oneline -10
```

## Success Patterns

### **High-Velocity Development**
- **Clear Requirements**: Specific, measurable objectives
- **Regular Feedback**: 15-minute check-ins during active development
- **Autonomous Execution**: Let AI handle implementation details
- **Focus on Value**: Prioritize user-facing functionality

### **Quality Maintenance**
- **Test-Driven**: Always validate functionality works
- **Performance Monitoring**: Track response times and resource usage
- **Code Review**: Human oversight of complex logic and architecture
- **Documentation**: Keep technical docs current

### **Effective Collaboration**  
- **Trust and Verify**: Let AI work autonomously but validate results
- **Clear Communication**: Use structured formats for requirements and feedback
- **Rapid Iteration**: Make small changes and test frequently
- **Learn and Adapt**: Adjust collaboration patterns based on what works

This guide provides the framework for highly effective collaborative development sessions that leverage both human creativity and AI execution capability.