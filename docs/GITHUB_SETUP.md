# GitHub Repository Setup and Worktree Configuration

## 1. Create GitHub Repository

### Option A: Using GitHub CLI (if installed)
```bash
# Install GitHub CLI if needed
sudo apt install gh  # Ubuntu/Debian
# or
brew install gh      # macOS

# Authenticate
gh auth login

# Create repository
gh repo create synapse --private --description "Neural text processing with biological-inspired pathways"
```

### Option B: Using GitHub Web Interface
1. Go to https://github.com/new
2. Repository name: `synapse`
3. Description: "Neural text processing with biological-inspired pathways"
4. Private/Public: Your choice
5. Don't initialize with README (we already have one)
6. Click "Create repository"

## 2. Connect Local Repository to GitHub

```bash
# Add remote origin (replace USERNAME with your GitHub username)
git remote add origin git@github.com:USERNAME/synapse.git

# Push to GitHub
git push -u origin main
```

## 3. Set Up Git Worktrees for Parallel Development

Git worktrees allow multiple Claude Code sessions to work on different features simultaneously without conflicts.

### Create Worktrees Directory Structure
```bash
# Create worktrees directory
mkdir -p worktrees

# Create feature branch for Readest integration
git branch feature/readest-integration

# Create worktree for Readest integration
git worktree add worktrees/readest-integration feature/readest-integration

# Create feature branch for UI development
git branch feature/ui-development

# Create worktree for UI development
git worktree add worktrees/ui-development feature/ui-development

# Create feature branch for backend optimization
git branch feature/backend-optimization

# Create worktree for backend optimization
git worktree add worktrees/backend-optimization feature/backend-optimization
```

## 4. Worktree Management Commands

### List all worktrees
```bash
git worktree list
```

### Remove a worktree
```bash
git worktree remove worktrees/feature-name
```

### Add a new worktree
```bash
git branch feature/new-feature
git worktree add worktrees/new-feature feature/new-feature
```

## 5. Parallel Claude Code Sessions Workflow

### Session 1: Main Development
```bash
cd /home/chris/dev/projects/claude/synapse
# Work on main branch or general development
```

### Session 2: Readest Integration
```bash
cd /home/chris/dev/projects/claude/synapse/worktrees/readest-integration
# Work on Readest integration features
# All changes isolated to feature/readest-integration branch
```

### Session 3: UI Development
```bash
cd /home/chris/dev/projects/claude/synapse/worktrees/ui-development
# Work on UI components and design
# All changes isolated to feature/ui-development branch
```

### Session 4: Backend Optimization
```bash
cd /home/chris/dev/projects/claude/synapse/worktrees/backend-optimization
# Work on backend performance and optimization
# All changes isolated to feature/backend-optimization branch
```

## 6. Merging Changes Back

### From worktree to main
```bash
# In main repository
cd /home/chris/dev/projects/claude/synapse

# Fetch latest changes
git fetch origin

# Merge feature branch
git merge feature/readest-integration

# Push to GitHub
git push origin main
```

### Pull changes from main to worktree
```bash
# In worktree
cd worktrees/readest-integration

# Pull latest main
git pull origin main

# Or rebase on main
git rebase main
```

## 7. Best Practices for Parallel Development

1. **Keep branches focused**: Each worktree should work on a specific feature
2. **Regular syncing**: Pull from main regularly to avoid conflicts
3. **Clear naming**: Use descriptive branch names (feature/, bugfix/, refactor/)
4. **Atomic commits**: Make small, focused commits
5. **Communication**: Document which session is working on what

## 8. Example Parallel Session Setup

```bash
# Terminal 1: Main development
tmux new-session -s main -c /home/chris/dev/projects/claude/synapse

# Terminal 2: Readest integration
tmux new-session -s readest -c /home/chris/dev/projects/claude/synapse/worktrees/readest-integration

# Terminal 3: UI development
tmux new-session -s ui -c /home/chris/dev/projects/claude/synapse/worktrees/ui-development

# Terminal 4: Backend optimization
tmux new-session -s backend -c /home/chris/dev/projects/claude/synapse/worktrees/backend-optimization
```

## 9. Monitoring Progress Across Worktrees

```bash
# Check status of all worktrees
for worktree in $(git worktree list --porcelain | grep "worktree" | cut -d' ' -f2); do
  echo "=== $worktree ==="
  git -C "$worktree" status --short
  echo
done
```

## 10. Cleanup When Features Complete

```bash
# After merging feature branch
git branch -d feature/readest-integration
git worktree remove worktrees/readest-integration
```

## Current Status

- ✅ Git repository initialized
- ✅ Initial commit created
- ⏳ Waiting for GitHub repository creation
- ⏳ Waiting for remote connection
- ⏳ Ready to create worktrees once pushed

## Next Steps

1. Create GitHub repository using one of the methods above
2. Connect local repo to GitHub
3. Push initial commit
4. Set up worktrees for parallel development
5. Start parallel Claude Code sessions in different worktrees