/**
 * Individual Pathway Visualization - Detailed view of a single pathway's decay curve
 * Shows decay history, strengthening events, confidence bands, and access patterns
 */

import React, { useMemo, useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { useDecayStore } from '../../stores/DecayStore.js';

const IndividualPathwayVisualization = ({ pathwayId, width = 800, height = 400, className = '' }) => {
  const svgRef = useRef();
  const [selectedTimeRange, setSelectedTimeRange] = useState('30d');
  
  const pathway = useDecayStore(state => state.pathways.get(pathwayId));
  const { strengthenPathway, setSelectedPathway } = useDecayStore();

  useEffect(() => {
    setSelectedPathway(pathwayId);
  }, [pathwayId, setSelectedPathway]);

  // Prepare time series data with confidence bands
  const timeSeriesData = useMemo(() => {
    if (!pathway?.decayHistory) return null;

    const now = new Date();
    const timeRanges = {
      '7d': 7 * 24 * 60 * 60 * 1000,
      '30d': 30 * 24 * 60 * 60 * 1000,
      '90d': 90 * 24 * 60 * 60 * 1000,
      '1y': 365 * 24 * 60 * 60 * 1000,
    };
    
    const startTime = now.getTime() - timeRanges[selectedTimeRange];
    const filteredHistory = pathway.decayHistory.filter(
      point => new Date(point.timestamp).getTime() >= startTime
    );

    // Generate decay curve with confidence bands
    const curveData = [];
    const strengtheningEvents = [];
    
    for (let i = 0; i < filteredHistory.length; i++) {
      const point = filteredHistory[i];
      const timestamp = new Date(point.timestamp);
      
      // Calculate confidence intervals based on usage variability
      const confidence = point.confidence || 0.95;
      const variance = (1 - confidence) * 0.2; // Higher uncertainty = wider bands
      
      curveData.push({
        timestamp,
        strength: point.strength,
        upperBound: Math.min(1.0, point.strength + variance),
        lowerBound: Math.max(0.0, point.strength - variance),
        confidence,
        accessCount: point.accessCount || 0,
        semanticImportance: point.semanticImportance || pathway.semanticImportance,
      });

      // Track strengthening events
      if (i > 0 && point.strength > filteredHistory[i - 1].strength) {
        strengtheningEvents.push({
          timestamp,
          strengthIncrease: point.strength - filteredHistory[i - 1].strength,
          reason: point.strengtheningReason || 'manual',
          type: point.strengtheningType || 'usage',
        });
      }
    }

    return { curveData, strengtheningEvents };
  }, [pathway, selectedTimeRange]);

  useEffect(() => {
    if (!timeSeriesData || !timeSeriesData.curveData.length) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const margin = { top: 30, right: 120, bottom: 60, left = 60 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const g = svg.append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Scales
    const xScale = d3.scaleTime()
      .domain(d3.extent(timeSeriesData.curveData, d => d.timestamp))
      .range([0, innerWidth]);

    const yScale = d3.scaleLinear()
      .domain([0, 1])
      .range([innerHeight, 0])
      .nice();

    // Create tooltip
    const tooltip = d3.select('body')
      .selectAll('.pathway-tooltip')
      .data([null])
      .join('div')
      .attr('class', 'pathway-tooltip')
      .style('position', 'absolute')
      .style('visibility', 'hidden')
      .style('background', 'rgba(0, 0, 0, 0.95)')
      .style('color', 'white')
      .style('padding', '16px')
      .style('border-radius', '12px')
      .style('font-size', '13px')
      .style('box-shadow', '0 8px 24px rgba(0, 0, 0, 0.4)')
      .style('pointer-events', 'none')
      .style('z-index', '1000')
      .style('max-width', '300px');

    // Confidence band area generator
    const confidenceArea = d3.area()
      .x(d => xScale(d.timestamp))
      .y0(d => yScale(d.lowerBound))
      .y1(d => yScale(d.upperBound))
      .curve(d3.curveCardinal);

    // Main decay line generator
    const decayLine = d3.line()
      .x(d => xScale(d.timestamp))
      .y(d => yScale(d.strength))
      .curve(d3.curveCardinal);

    // Draw confidence band
    g.append('path')
      .datum(timeSeriesData.curveData)
      .attr('class', 'confidence-band')
      .attr('d', confidenceArea)
      .style('fill', '#e0f2ff')
      .style('opacity', 0.6);

    // Draw decay curve
    const pathElement = g.append('path')
      .datum(timeSeriesData.curveData)
      .attr('class', 'decay-curve')
      .attr('d', decayLine)
      .style('fill', 'none')
      .style('stroke-width', 3)
      .style('stroke', '#2563eb');

    // Animate the curve drawing
    const totalLength = pathElement.node().getTotalLength();
    pathElement
      .attr('stroke-dasharray', totalLength + ' ' + totalLength)
      .attr('stroke-dashoffset', totalLength)
      .transition()
      .duration(2000)
      .ease(d3.easeLinear)
      .attr('stroke-dashoffset', 0);

    // Add data points with neural pulse effect
    const dataPoints = g.selectAll('.data-point')
      .data(timeSeriesData.curveData)
      .join('circle')
      .attr('class', 'data-point')
      .attr('cx', d => xScale(d.timestamp))
      .attr('cy', d => yScale(d.strength))
      .attr('r', 4)
      .style('fill', d => {
        if (d.strength <= 0.3) return '#ef4444'; // Critical
        if (d.strength <= 0.5) return '#f59e0b'; // Warning
        return '#10b981'; // Healthy
      })
      .style('stroke', '#fff')
      .style('stroke-width', 2)
      .style('cursor', 'pointer')
      .on('mouseover', function(event, d) {
        d3.select(this)
          .transition()
          .duration(200)
          .attr('r', 6);

        const formatTime = d3.timeFormat('%b %d, %Y at %I:%M %p');
        const statusLabel = d.strength <= 0.3 ? 'Critical' : 
                           d.strength <= 0.5 ? 'Warning' : 'Healthy';

        tooltip
          .style('visibility', 'visible')
          .html(`
            <div style="font-weight: bold; margin-bottom: 8px; color: #00d4ff;">
              ${pathway.title || pathway.concept}
            </div>
            <div style="margin-bottom: 4px;">
              <strong>Strength:</strong> ${(d.strength * 100).toFixed(1)}% (${statusLabel})
            </div>
            <div style="margin-bottom: 4px;">
              <strong>Confidence:</strong> ${(d.confidence * 100).toFixed(1)}%
            </div>
            <div style="margin-bottom: 4px;">
              <strong>Access Count:</strong> ${d.accessCount}
            </div>
            <div style="margin-bottom: 4px;">
              <strong>Importance:</strong> ${(d.semanticImportance * 100).toFixed(1)}%
            </div>
            <div style="font-size: 11px; opacity: 0.8; margin-top: 8px;">
              ${formatTime(d.timestamp)}
            </div>
          `);

        // Add neural pulse effect
        g.append('circle')
          .attr('cx', xScale(d.timestamp))
          .attr('cy', yScale(d.strength))
          .attr('r', 6)
          .style('fill', 'none')
          .style('stroke', '#00ffff')
          .style('stroke-width', 2)
          .style('opacity', 0.8)
          .transition()
          .duration(1500)
          .attr('r', 30)
          .style('opacity', 0)
          .remove();
      })
      .on('mousemove', function(event) {
        tooltip
          .style('top', (event.pageY - 10) + 'px')
          .style('left', (event.pageX + 10) + 'px');
      })
      .on('mouseout', function() {
        d3.select(this)
          .transition()
          .duration(200)
          .attr('r', 4);

        tooltip.style('visibility', 'hidden');
      });

    // Draw strengthening events as spikes
    const strengtheningSpikes = g.selectAll('.strengthening-event')
      .data(timeSeriesData.strengtheningEvents)
      .join('g')
      .attr('class', 'strengthening-event')
      .attr('transform', d => `translate(${xScale(d.timestamp)}, 0)`);

    // Spike lines
    strengtheningSpikes.append('line')
      .attr('x1', 0)
      .attr('x2', 0)
      .attr('y1', innerHeight)
      .attr('y2', d => yScale(Math.min(1.0, d.strengthIncrease * 3))) // Exaggerate for visibility
      .style('stroke', '#fbbf24')
      .style('stroke-width', 2)
      .style('opacity', 0.8);

    // Spike markers
    strengtheningSpikes.append('circle')
      .attr('cx', 0)
      .attr('cy', d => yScale(Math.min(1.0, d.strengthIncrease * 3)))
      .attr('r', 6)
      .style('fill', '#fbbf24')
      .style('stroke', '#fff')
      .style('stroke-width', 2)
      .style('cursor', 'pointer')
      .on('mouseover', function(event, d) {
        const formatTime = d3.timeFormat('%b %d, %Y at %I:%M %p');
        const typeLabels = {
          usage: '👁️ Usage',
          manual: '✋ Manual',
          automatic: '🤖 Automatic',
          emergency: '🚨 Emergency',
        };

        tooltip
          .style('visibility', 'visible')
          .html(`
            <div style="font-weight: bold; margin-bottom: 8px; color: #fbbf24;">
              Strengthening Event
            </div>
            <div style="margin-bottom: 4px;">
              <strong>Type:</strong> ${typeLabels[d.type] || d.type}
            </div>
            <div style="margin-bottom: 4px;">
              <strong>Strength Increase:</strong> +${(d.strengthIncrease * 100).toFixed(1)}%
            </div>
            <div style="margin-bottom: 4px;">
              <strong>Reason:</strong> ${d.reason}
            </div>
            <div style="font-size: 11px; opacity: 0.8; margin-top: 8px;">
              ${formatTime(d.timestamp)}
            </div>
          `);
      })
      .on('mouseout', function() {
        tooltip.style('visibility', 'hidden');
      });

    // Critical threshold line
    g.append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', yScale(0.3))
      .attr('y2', yScale(0.3))
      .style('stroke', '#ef4444')
      .style('stroke-width', 2)
      .style('stroke-dasharray', '5,5')
      .style('opacity', 0.7);

    g.append('text')
      .attr('x', innerWidth - 5)
      .attr('y', yScale(0.3) - 5)
      .style('text-anchor', 'end')
      .style('font-size', '11px')
      .style('font-weight', 'bold')
      .style('fill', '#ef4444')
      .text('Critical (30%)');

    // Warning threshold line
    g.append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', yScale(0.5))
      .attr('y2', yScale(0.5))
      .style('stroke', '#f59e0b')
      .style('stroke-width', 1)
      .style('stroke-dasharray', '3,3')
      .style('opacity', 0.5);

    g.append('text')
      .attr('x', innerWidth - 5)
      .attr('y', yScale(0.5) - 5)
      .style('text-anchor', 'end')
      .style('font-size', '11px')
      .style('fill', '#f59e0b')
      .text('Warning (50%)');

    // Axes
    const xAxis = d3.axisBottom(xScale)
      .tickFormat(d3.timeFormat('%m/%d'));

    g.append('g')
      .attr('transform', `translate(0, ${innerHeight})`)
      .call(xAxis)
      .selectAll('text')
      .style('font-size', '11px');

    const yAxis = d3.axisLeft(yScale)
      .tickFormat(d => `${(d * 100).toFixed(0)}%`);

    g.append('g')
      .call(yAxis)
      .selectAll('text')
      .style('font-size', '11px');

    // Axis labels
    svg.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', 15)
      .attr('x', -(height / 2))
      .style('text-anchor', 'middle')
      .style('font-size', '12px')
      .style('font-weight', 'bold')
      .text('Pathway Strength');

    svg.append('text')
      .attr('x', width / 2)
      .attr('y', height - 10)
      .style('text-anchor', 'middle')
      .style('font-size', '12px')
      .style('font-weight', 'bold')
      .text('Time');

    // Legend
    const legend = svg.append('g')
      .attr('transform', `translate(${width - margin.right + 10}, ${margin.top})`);

    const legendData = [
      { label: 'Decay Curve', color: '#2563eb', type: 'line' },
      { label: 'Confidence Band', color: '#e0f2ff', type: 'area' },
      { label: 'Strengthening', color: '#fbbf24', type: 'spike' },
      { label: 'Critical Zone', color: '#ef4444', type: 'dash' },
    ];

    const legendItems = legend.selectAll('.legend-item')
      .data(legendData)
      .join('g')
      .attr('class', 'legend-item')
      .attr('transform', (d, i) => `translate(0, ${i * 25})`);

    legendItems.each(function(d) {
      const item = d3.select(this);
      if (d.type === 'line') {
        item.append('line')
          .attr('x1', 0).attr('x2', 15)
          .attr('y1', 6).attr('y2', 6)
          .style('stroke', d.color)
          .style('stroke-width', 3);
      } else if (d.type === 'area') {
        item.append('rect')
          .attr('width', 15).attr('height', 12)
          .style('fill', d.color);
      } else if (d.type === 'spike') {
        item.append('circle')
          .attr('cx', 7).attr('cy', 6)
          .attr('r', 5)
          .style('fill', d.color);
      } else if (d.type === 'dash') {
        item.append('line')
          .attr('x1', 0).attr('x2', 15)
          .attr('y1', 6).attr('y2', 6)
          .style('stroke', d.color)
          .style('stroke-dasharray', '3,3');
      }

      item.append('text')
        .attr('x', 20)
        .attr('y', 6)
        .attr('dy', '0.35em')
        .style('font-size', '11px')
        .text(d.label);
    });

    // Cleanup
    return () => {
      d3.select('body').selectAll('.pathway-tooltip').remove();
    };
  }, [timeSeriesData, width, height, selectedTimeRange]);

  if (!pathway) {
    return (
      <div className={`pathway-visualization-container ${className}`}>
        <div className="no-pathway-message">
          <div className="neural-icon">🔍</div>
          <p>No pathway selected</p>
          <small>Select a pathway to view detailed decay analysis</small>
        </div>
      </div>
    );
  }

  return (
    <div className={`pathway-visualization-container ${className}`}>
      <div className="pathway-header">
        <div className="pathway-info">
          <h3 className="pathway-title">
            {pathway.title || pathway.concept}
          </h3>
          <div className="pathway-meta">
            <span className={`status-badge ${pathway.status}`}>
              {pathway.status.charAt(0).toUpperCase() + pathway.status.slice(1)}
            </span>
            <span className="strength-indicator">
              {(pathway.currentStrength * 100).toFixed(1)}% strength
            </span>
            <span className="last-accessed">
              Last accessed: {new Date(pathway.lastAccessed).toLocaleDateString()}
            </span>
          </div>
        </div>
        
        <div className="pathway-controls">
          <select 
            value={selectedTimeRange}
            onChange={(e) => setSelectedTimeRange(e.target.value)}
            className="time-range-select"
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="1y">Last year</option>
          </select>
          
          <button 
            onClick={() => strengthenPathway(pathway.id, 'manual')}
            className="strengthen-button"
            disabled={pathway.currentStrength >= 0.95}
          >
            ⚡ Strengthen
          </button>
        </div>
      </div>

      <div className="visualization-content">
        <svg 
          ref={svgRef}
          width={width}
          height={height}
          className="pathway-decay-chart"
          style={{ background: '#fafafa', borderRadius: '8px' }}
        />
      </div>

      <div className="pathway-insights">
        <div className="insight-grid">
          <div className="insight-card">
            <div className="insight-label">Decay Rate</div>
            <div className="insight-value">
              {((pathway.decayRate || 0.01) * 100).toFixed(2)}%/day
            </div>
          </div>
          <div className="insight-card">
            <div className="insight-label">Semantic Importance</div>
            <div className="insight-value">
              {((pathway.semanticImportance || 0.5) * 100).toFixed(0)}%
            </div>
          </div>
          <div className="insight-card">
            <div className="insight-label">Days Since Access</div>
            <div className="insight-value">
              {pathway.daysSinceAccess?.toFixed(1) || 'N/A'}
            </div>
          </div>
          <div className="insight-card">
            <div className="insight-label">Confidence</div>
            <div className="insight-value">
              {((pathway.confidence || 0.95) * 100).toFixed(0)}%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default IndividualPathwayVisualization;