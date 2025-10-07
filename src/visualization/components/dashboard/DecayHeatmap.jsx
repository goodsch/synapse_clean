/**
 * Decay Heatmap - Temporal visualization of pathway strength over time
 * Uses color gradients and smooth transitions to show decay patterns
 */

import React, { useMemo, useEffect, useRef } from 'react';
import * as d3 from 'd3';

const DecayHeatmap = ({ data, width = 800, height = 200, className = '' }) => {
  const svgRef = useRef();

  // Memoize scales and color schemes
  const { xScale, yScale, colorScale, processedData } = useMemo(() => {
    if (!data || data.length === 0) return {};

    const margin = { top: 20, right: 40, bottom: 40, left: 60 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    // Time scale for x-axis
    const xScale = d3.scaleTime()
      .domain(d3.extent(data, d => d.date))
      .range([0, innerWidth]);

    // Categories for y-axis (strength levels)
    const categories = ['critical', 'warning', 'healthy', 'avgStrength'];
    const yScale = d3.scaleBand()
      .domain(categories)
      .range([0, innerHeight])
      .padding(0.05);

    // Color scale for decay intensity
    const colorScale = d3.scaleSequential()
      .domain([0, 1])
      .interpolator(d3.interpolateViridis);

    // Process data for heatmap cells
    const processedData = data.flatMap(d => 
      categories.map(category => ({
        date: d.date,
        category,
        value: category === 'avgStrength' ? d.avgStrength : d[category] / 100, // Normalize counts
        rawValue: d[category],
        day: d.day,
      }))
    );

    return { xScale, yScale, colorScale, processedData, margin, innerWidth, innerHeight };
  }, [data, width, height]);

  useEffect(() => {
    if (!processedData || !xScale || !yScale || !colorScale) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove(); // Clear previous render

    const margin = { top: 20, right: 40, bottom: 40, left: 60 };
    const g = svg.append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Create tooltip
    const tooltip = d3.select('body')
      .selectAll('.heatmap-tooltip')
      .data([null])
      .join('div')
      .attr('class', 'heatmap-tooltip')
      .style('position', 'absolute')
      .style('visibility', 'hidden')
      .style('background', 'rgba(0, 0, 0, 0.9)')
      .style('color', 'white')
      .style('padding', '12px')
      .style('border-radius', '8px')
      .style('font-size', '12px')
      .style('box-shadow', '0 4px 12px rgba(0, 0, 0, 0.3)')
      .style('pointer-events', 'none')
      .style('z-index', '1000');

    // Draw heatmap cells
    g.selectAll('.heatmap-cell')
      .data(processedData)
      .join('rect')
      .attr('class', 'heatmap-cell')
      .attr('x', d => xScale(d.date) - (xScale.range()[1] / processedData.length * 0.4))
      .attr('y', d => yScale(d.category))
      .attr('width', xScale.range()[1] / (data.length - 1) * 0.8)
      .attr('height', yScale.bandwidth())
      .attr('fill', d => {
        if (d.category === 'avgStrength') {
          return colorScale(d.value);
        } else {
          // Use different color scale for counts
          const intensity = Math.min(d.rawValue / 50, 1); // Normalize to max 50 pathways
          return d3.interpolateReds(intensity);
        }
      })
      .attr('stroke', '#fff')
      .attr('stroke-width', 0.5)
      .style('cursor', 'pointer')
      .on('mouseover', function(event, d) {
        d3.select(this)
          .transition()
          .duration(200)
          .attr('stroke-width', 2)
          .attr('stroke', '#333');

        const formatDate = d3.timeFormat('%b %d');
        const formatValue = d.category === 'avgStrength' 
          ? `${(d.value * 100).toFixed(1)}%` 
          : `${d.rawValue} pathways`;

        tooltip
          .style('visibility', 'visible')
          .html(`
            <div style="font-weight: bold; margin-bottom: 4px;">
              ${formatDate(d.date)}
            </div>
            <div style="margin-bottom: 2px;">
              <strong>${getCategoryLabel(d.category)}:</strong> ${formatValue}
            </div>
            <div style="font-size: 11px; opacity: 0.8;">
              Day ${30 - d.day} ago
            </div>
          `);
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
          .attr('stroke-width', 0.5)
          .attr('stroke', '#fff');

        tooltip.style('visibility', 'hidden');
      });

    // Add neural pulse animation to recently active cells
    const recentData = processedData.filter(d => d.day <= 1);
    g.selectAll('.neural-pulse')
      .data(recentData)
      .join('circle')
      .attr('class', 'neural-pulse')
      .attr('cx', d => xScale(d.date))
      .attr('cy', d => yScale(d.category) + yScale.bandwidth() / 2)
      .attr('r', 0)
      .attr('fill', 'none')
      .attr('stroke', '#00ffff')
      .attr('stroke-width', 2)
      .attr('opacity', 0.8)
      .call(selection => {
        selection
          .transition()
          .duration(2000)
          .ease(d3.easeLinear)
          .attr('r', 20)
          .attr('opacity', 0)
          .on('end', function() {
            d3.select(this).attr('r', 0).attr('opacity', 0.8);
          });
      });

    // X-axis
    const xAxis = d3.axisBottom(xScale)
      .tickFormat(d3.timeFormat('%m/%d'))
      .ticks(8);

    g.append('g')
      .attr('transform', `translate(0, ${yScale.range()[1]})`)
      .call(xAxis)
      .selectAll('text')
      .style('font-size', '10px');

    // Y-axis
    const yAxis = d3.axisLeft(yScale)
      .tickFormat(getCategoryLabel);

    g.append('g')
      .call(yAxis)
      .selectAll('text')
      .style('font-size', '11px');

    // Add axis labels
    svg.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', 15)
      .attr('x', -(height / 2))
      .style('text-anchor', 'middle')
      .style('font-size', '12px')
      .style('font-weight', 'bold')
      .text('Pathway Status');

    svg.append('text')
      .attr('x', width / 2)
      .attr('y', height - 5)
      .style('text-anchor', 'middle')
      .style('font-size', '12px')
      .style('font-weight', 'bold')
      .text('Time (30 days)');

    // Add legend
    const legendData = [
      { label: 'Low Activity', color: colorScale(0.2) },
      { label: 'Medium Activity', color: colorScale(0.5) },
      { label: 'High Activity', color: colorScale(0.8) },
    ];

    const legend = svg.append('g')
      .attr('transform', `translate(${width - margin.right + 10}, ${margin.top})`);

    const legendItems = legend.selectAll('.legend-item')
      .data(legendData)
      .join('g')
      .attr('class', 'legend-item')
      .attr('transform', (d, i) => `translate(0, ${i * 20})`);

    legendItems.append('rect')
      .attr('width', 12)
      .attr('height', 12)
      .attr('fill', d => d.color)
      .attr('stroke', '#fff')
      .attr('stroke-width', 0.5);

    legendItems.append('text')
      .attr('x', 16)
      .attr('y', 6)
      .attr('dy', '0.35em')
      .style('font-size', '10px')
      .text(d => d.label);

    // Cleanup tooltip on unmount
    return () => {
      d3.select('body').selectAll('.heatmap-tooltip').remove();
    };
  }, [processedData, xScale, yScale, colorScale, width, height]);

  function getCategoryLabel(category) {
    const labels = {
      critical: 'Critical (≤30%)',
      warning: 'Warning (≤50%)',
      healthy: 'Healthy (>50%)',
      avgStrength: 'Avg Strength',
    };
    return labels[category] || category;
  }

  if (!data || data.length === 0) {
    return (
      <div className={`decay-heatmap-container ${className}`}>
        <div className="no-data-message">
          <div className="neural-icon">🧠</div>
          <p>No pathway data available</p>
          <small>Start accessing content to see decay patterns</small>
        </div>
      </div>
    );
  }

  return (
    <div className={`decay-heatmap-container ${className}`}>
      <svg 
        ref={svgRef}
        width={width}
        height={height}
        className="decay-heatmap"
        style={{ background: '#fafafa', borderRadius: '8px' }}
      />
      <div className="heatmap-description">
        <p>
          <strong>Darker colors</strong> indicate higher pathway activity.
          <strong>Pulsing circles</strong> show recent neural firings.
        </p>
      </div>
    </div>
  );
};

export default DecayHeatmap;