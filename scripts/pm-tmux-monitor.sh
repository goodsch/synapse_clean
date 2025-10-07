#!/bin/bash

# PM-Swarm Tmux Monitor - View all swarms simultaneously

echo "🔍 Synapse PM-Swarm Multi-Monitor"
echo "================================="

# Create a new tmux session for monitoring
tmux new-session -d -s monitor

# Split into 4 panes for monitoring
tmux split-window -h -t monitor
tmux split-window -v -t monitor:0.0
tmux split-window -v -t monitor:0.1

# Attach to different sessions in each pane
tmux send-keys -t monitor:0.0 'tmux attach -t pm-main' C-m
tmux send-keys -t monitor:0.1 'tmux attach -t analysis-v1' C-m
tmux send-keys -t monitor:0.2 'tmux attach -t analysis-v2' C-m
tmux send-keys -t monitor:0.3 'tmux attach -t analysis-integrations' C-m

# Set pane titles
tmux select-pane -t monitor:0.0 -T "PM-MAIN"
tmux select-pane -t monitor:0.1 -T "ANALYSIS-V1"
tmux select-pane -t monitor:0.2 -T "ANALYSIS-V2"
tmux select-pane -t monitor:0.3 -T "INTEGRATIONS"

# Attach to monitor session
echo "Attaching to monitor session..."
echo "Use Ctrl+b then arrow keys to navigate panes"
echo "Use Ctrl+b, d to detach"
tmux attach -t monitor