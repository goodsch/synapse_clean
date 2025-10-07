# Neural Decay Visualization - User Guide

## Getting Started

The Neural Decay Visualization system helps you monitor and maintain your knowledge pathways by visualizing how memories strengthen or weaken over time.

### Accessing the Decay Dashboard

1. Navigate to NeuroGarden
2. Click "Decay Monitor" in the sidebar
3. View real-time decay metrics for all pathways

## Understanding Neural Decay

### What is Neural Decay?

Neural decay mimics how human memory works:
- **Pathways strengthen** when you use them (review content, make connections)
- **Pathways weaken** when not reinforced (forgotten over time)
- **Critical pathways** need immediate attention to prevent knowledge loss

### Decay Types

#### 1. Temporal Decay
- **What it is**: Time-based weakening
- **Formula**: Exponential decay over days
- **Example**: A pathway with 0.75 strength decays to 0.68 after 7 days

#### 2. Usage Decay
- **What it is**: Frequency-based adjustment
- **Formula**: Less-used pathways decay faster
- **Example**: Rarely accessed pathways lose strength 2x faster

#### 3. Semantic Decay
- **What it is**: Importance-based resistance
- **Formula**: High-importance concepts resist decay
- **Example**: Core concepts decay 50% slower

#### 4. Confidence Decay
- **What it is**: Certainty-based resistance
- **Formula**: High-confidence pathways are more stable
- **Example**: 90% confidence pathways resist 45% of decay

### Urgency Levels

| Level | Strength | Color | Action Needed |
|-------|----------|-------|---------------|
| **Critical** | < 30% | Red | Immediate strengthening required |
| **Warning** | 30-50% | Orange | Schedule review within 7 days |
| **Moderate** | 50-70% | Yellow | Monitor for changes |
| **Healthy** | > 70% | Green | No action needed |

## Dashboard Overview

### Main Visualization Panel

#### Temporal Heatmap
```
┌─────────────────────────────────────────┐
│  30-Day Pathway Strength Evolution      │
├─────────────────────────────────────────┤
│                                         │
│  ████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░  │ Pathway A (Critical)
│  ██████████████████░░░░░░░░░░░░░░░░░░  │ Pathway B (Warning)
│  ████████████████████████████████████  │ Pathway C (Healthy)
│                                         │
│  Day 0  Day 7  Day 14  Day 21  Day 30  │
└─────────────────────────────────────────┘
```

**Features**:
- **X-axis**: Time (past 30 days)
- **Y-axis**: Individual pathways
- **Color**: Strength level (red = weak, green = strong)
- **Hover**: View exact strength values and predictions

#### Usage Timeline
```
Strength
   1.0 ┤           ╭──╮
       │          ╱    ╲    Strengthening events (★)
   0.8 ┤       ╭─╯      ╰─╮    ★           ★
       │      ╱            ╲  ╱ ╲        ╱ ╲
   0.6 ┤    ╱              ╲╱   ╲╭─────╯   ╰──
       │   ╱                      ╰─╮
   0.4 ┤  ╱                          ╰──────
       │ ╱
   0.2 ┼─────────────────────────────────────
       └──────────────────────────────────────→ Time
```

**Features**:
- **Line graph**: Pathway strength over time
- **Stars (★)**: Manual strengthening events
- **Annotations**: Access points and interventions
- **Predictions**: Dotted lines show future decay

### Statistics Panel

```
╔═══════════════════════════════════════════╗
║  System Overview                          ║
╠═══════════════════════════════════════════╣
║  Total Pathways: 1,247                    ║
║  Average Strength: 68%                    ║
║  Critical: 23 (1.8%)                      ║
║  Warning: 156 (12.5%)                     ║
║  Healthy: 1,068 (85.7%)                   ║
╚═══════════════════════════════════════════╝
```

### Critical Pathways List

```
⚠️ Requires Immediate Attention

1. Python → Machine Learning
   Strength: 28% | Predicted (7d): 21%
   Last accessed: 15 days ago
   [Strengthen] [Review Content]

2. Neural Networks → Deep Learning
   Strength: 32% | Predicted (7d): 24%
   Last accessed: 12 days ago
   [Strengthen] [Review Content]
```

## Using the Decay Monitor

### Viewing Pathway Details

**Step 1**: Click on any pathway in the heatmap or list

**Step 2**: View detailed information:
```
╔══════════════════════════════════════════════╗
║  Python → Machine Learning                   ║
╠══════════════════════════════════════════════╣
║  Current Strength: 72%                       ║
║  Decay Rate: 0.015/day                       ║
║  Last Accessed: 3 days ago                   ║
║  Half-life: 46 days                          ║
║                                              ║
║  Predictions:                                ║
║    7 days:  68% │ 30 days: 51%              ║
║   14 days:  61% │ 60 days: 38%              ║
║                                              ║
║  Usage History (last 30 days):               ║
║    Sep 28: 5 accesses (avg boost: 1.15)     ║
║    Sep 25: 3 accesses (avg boost: 1.10)     ║
║    Sep 20: 2 accesses (avg boost: 1.05)     ║
║                                              ║
║  Recommendations:                            ║
║    ⚠️ Schedule review (strength < 50% in    ║
║       30 days)                               ║
║    💡 Increase usage frequency               ║
╚══════════════════════════════════════════════╝
```

### Filtering Pathways

**By Urgency**:
```
[All Pathways ▼] [Critical] [Warning] [Healthy]
```

**By Type**:
```
☑ Semantic  ☑ Temporal  ☑ Contextual  ☑ Episodic
```

**By Strength Range**:
```
Minimum Strength: [====○------] 40%
Maximum Strength: [==========○] 100%
```

**By Last Accessed**:
```
Show pathways not accessed in: [7 ▼] days
```

### Strengthening Pathways

#### Manual Strengthening

**Step 1**: Select pathways to strengthen
- Click checkboxes next to pathway names
- Or use "Select All Critical" button

**Step 2**: Choose boost factor
```
Boost Factor: [====○------] 1.3x
              Light  Normal  Strong
```

**Step 3**: Click "Strengthen Selected"
- Pathways update immediately
- Green animation shows strength increase
- Notification confirms success

#### Batch Strengthening

**Quick Actions**:
```
╔═══════════════════════════════════════════╗
║  Quick Actions                            ║
╠═══════════════════════════════════════════╣
║  [⚡ Emergency Strengthen]                ║
║  Boost all critical pathways (1.5x)       ║
║                                           ║
║  [🔒 Preserve Important]                  ║
║  Lock high-importance pathways (1.3x)     ║
║                                           ║
║  [🔧 Maintenance Sweep]                   ║
║  Strengthen warning pathways (1.2x)       ║
╚═══════════════════════════════════════════╝
```

### Understanding Predictions

#### Prediction Timeline

```
Day 0  │ Strength: 75%  (current)
Day 1  │ Strength: 74%  ↓ 1%
Day 7  │ Strength: 68%  ↓ 7%
Day 14 │ Strength: 61%  ↓ 14%
Day 30 │ Strength: 51%  ↓ 24%  ⚠️ Warning threshold
Day 60 │ Strength: 38%  ↓ 37%  🔴 Critical threshold
Day 90 │ Strength: 28%  ↓ 47%  ❌ Severe decay
```

#### Decay Velocity

**What it means**:
- Negative values indicate strength loss
- Example: `-0.0108` = losing 1.08% strength per day

**Reading the graph**:
```
   Fast Decay     │  Slow Decay
                  │
   ╲              │      ╲
    ╲             │       ╲
     ╲            │        ╲
      ╲           │         ─
       ╲          │          ─
        ╲         │           ─
         ↓        │            ↓
```

### Monitoring Alerts

#### Active Alerts Panel

```
🚨 Active Alerts (5)

HIGH PRIORITY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️ Python → Machine Learning
   Days until critical: 12
   Action: Strengthen immediately
   [View Details] [Strengthen]

⚠️ Data Science → Statistics
   Days until critical: 8
   Action: Schedule review
   [View Details] [Strengthen]

MEDIUM PRIORITY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
⚠️ Neural Networks → Deep Learning
   Days until warning: 15
   Action: Increase usage frequency
   [View Details]
```

#### Notifications

**Browser Notifications** (if enabled):
```
┌────────────────────────────────────┐
│ 🧠 Synapse Decay Alert             │
├────────────────────────────────────┤
│ 3 pathways require attention       │
│ • Python → ML (critical)           │
│ • Statistics (warning)             │
│ • NLP (warning)                    │
│                                    │
│ [View Dashboard] [Dismiss]         │
└────────────────────────────────────┘
```

## Advanced Features

### Decay Simulation

**Purpose**: Predict future pathway states under different scenarios

**Step 1**: Click "Run Simulation"

**Step 2**: Configure scenarios:
```
╔═══════════════════════════════════════════╗
║  Scenario 1: No Intervention              ║
╠═══════════════════════════════════════════╣
║  Time Period: [90 ▼] days                 ║
║  Decay Rate: [1.0x ▼] (normal)            ║
║  Strengthening: [None ▼]                  ║
╚═══════════════════════════════════════════╝

╔═══════════════════════════════════════════╗
║  Scenario 2: Weekly Strengthening         ║
╠═══════════════════════════════════════════╣
║  Time Period: [90 ▼] days                 ║
║  Decay Rate: [1.0x ▼] (normal)            ║
║  Strengthening: [Every 7 days ▼]          ║
║  Boost Factor: [1.3x ▼]                   ║
╚═══════════════════════════════════════════╝
```

**Step 3**: View results:
```
Scenario Comparison
───────────────────────────────────────
                 No Int.  Weekly  Daily
Final Strength     31%     82%     95%
Pathways Critical  12      0       0
Strengthening Ops  0       12      90
Effectiveness      LOW     HIGH    HIGH
Risk Level         HIGH    LOW     LOW
```

### Trend Analysis

**Access**: Click "View Trends" → Select time period

**30-Day Overview**:
```
Strengthening Activity
──────────────────────────────────────────
│
│      ●              ●
│           ●                    ●
│    ●         ●           ●
│                    ●               ●
└───────────────────────────────────────→
Sep 1              Sep 15         Sep 30

Total Events: 342
Avg Daily: 11.4
Most Active: Sep 25 (28 events)
```

**Strength Distribution**:
```
Strong (>70%)    ████████████████████  68%
Moderate (50-70%) ████████              20%
Weak (30-50%)     ███                    8%
Critical (<30%)   █                      4%
```

### Exporting Data

**Export Options**:
```
╔═══════════════════════════════════════════╗
║  Export Decay Data                        ║
╠═══════════════════════════════════════════╣
║  Format:                                  ║
║    ○ JSON (complete data)                 ║
║    ○ CSV (spreadsheet compatible)         ║
║    ○ PDF (report format)                  ║
║                                           ║
║  Include:                                 ║
║    ☑ Current metrics                      ║
║    ☑ Predictions                          ║
║    ☑ Usage history                        ║
║    ☑ Recommendations                      ║
║                                           ║
║  Filter:                                  ║
║    ● All pathways                         ║
║    ○ Critical only                        ║
║    ○ Selected pathways                    ║
║                                           ║
║  [Cancel]              [Export]           ║
╚═══════════════════════════════════════════╝
```

## Best Practices

### Daily Routine

**Morning (5 minutes)**:
1. Check dashboard for critical alerts
2. Strengthen any critical pathways
3. Review top 3 warning pathways

**Evening (5 minutes)**:
1. Review pathways you used today
2. Check prediction trends
3. Plan next day's strengthening

### Weekly Routine

**Sunday Review (15 minutes)**:
1. Run 30-day simulation
2. Review decay trends
3. Identify patterns in pathway decay
4. Plan strengthening strategy for week
5. Export critical pathways report

### Monthly Routine

**First Sunday (30 minutes)**:
1. Run 90-day simulation
2. Analyze monthly trends
3. Review strengthening effectiveness
4. Adjust decay monitoring settings
5. Archive previous month's data

### Strengthening Strategy

**When to Strengthen**:
- **Immediately**: Critical pathways (< 30%)
- **Within 7 days**: Warning pathways (30-50%)
- **Proactively**: Important pathways before they weaken

**How Much to Strengthen**:
- **Emergency**: 1.5x boost (rare, critical situations)
- **Standard**: 1.2-1.3x boost (normal maintenance)
- **Light**: 1.1x boost (preventive, frequent)

**Frequency Guidelines**:
- **Critical pathways**: Daily until healthy
- **Important pathways**: Weekly maintenance
- **Normal pathways**: Monthly check-ins

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `d` | Open Decay Dashboard |
| `f` | Focus filter input |
| `s` | Strengthen selected pathways |
| `a` | Select/deselect all |
| `↑/↓` | Navigate pathway list |
| `Enter` | View pathway details |
| `Esc` | Close details panel |
| `r` | Refresh data |
| `t` | Toggle timeline view |
| `h` | Toggle heatmap view |
| `?` | Show keyboard shortcuts |

## Accessibility Features

### Screen Reader Support
- All visualizations have text alternatives
- Pathway states announced on change
- Alert priorities clearly indicated

### High Contrast Mode
- Enable in settings
- Enhanced color differentiation
- Increased text contrast

### Keyboard Navigation
- Full keyboard support
- Clear focus indicators
- Logical tab order

## Troubleshooting

### Dashboard Not Loading

**Solution 1**: Refresh the page
```
Press F5 or Ctrl+R (Cmd+R on Mac)
```

**Solution 2**: Clear cache
```
Settings → Privacy → Clear Browsing Data
```

**Solution 3**: Check connection
```
Look for "🟢 Live Updates" indicator
If red, click to reconnect
```

### Pathways Not Updating

**Check WebSocket connection**:
```
Bottom right corner:
🟢 Connected (good)
🔴 Disconnected (reconnecting)
```

**Manual refresh**:
```
Click refresh icon or press 'r'
```

### Strengthening Not Working

**Verify selection**:
- Ensure pathways are checked
- Look for blue highlight

**Check rate limits**:
```
Error: "Rate limit exceeded"
Solution: Wait 1 minute before trying again
```

**Verify permissions**:
```
Error: "Forbidden"
Solution: Contact administrator for access
```

### Predictions Seem Wrong

**Verify decay rate**:
- Check pathway details
- Normal rate: 0.01-0.03 per day

**Check last accessed date**:
- Ensure date is recent
- Old dates cause steep predictions

**Recalculate**:
```
Pathway Details → Actions → Recalculate Predictions
```

## FAQ

**Q: How often should I check the decay dashboard?**
A: Daily for 5 minutes to catch critical issues. Weekly for deeper review.

**Q: What's a good average strength to maintain?**
A: Aim for 65-75% average strength across all pathways.

**Q: Can I disable decay for important pathways?**
A: Use high boost factors (1.5x) weekly to effectively "lock" pathways.

**Q: How accurate are the predictions?**
A: Very accurate for 7-30 days. Beyond 60 days, consider them estimates.

**Q: What happens if a pathway reaches 0%?**
A: It's archived but not deleted. Can be restored via strengthening.

**Q: Can I customize decay rates?**
A: Currently system-calculated. Future versions may allow customization.

**Q: How do I know if my strengthening strategy is working?**
A: Check "Trends" for upward strength patterns and fewer alerts.

**Q: Are there mobile apps?**
A: Web interface is mobile-responsive. Native apps planned for future.

---

## Getting Help

- **Documentation**: https://docs.synapse.local/decay
- **Support**: support@synapse.local
- **Community**: community.synapse.local
- **Issue Tracker**: github.com/synapse/issues

---

**Document Version**: 1.0.0
**Last Updated**: 2025-10-01
**Author**: Documentation Engineer
**Status**: Production Ready
