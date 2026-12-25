import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import TransitScoreCard from '../components/map/TransitScoreCard.jsx';

describe('TransitScoreCard component', () => {
  const mockLocationData = {
    isLive: true,
    dataSource: 'OpenStreetMap Overpass + Mapbox',
    resolvedCoordinates: { precision: 'exact' },
    transitMetrics: {
      score: 92,
      grade: "Rider's Paradise",
      commuteEstimates: {
        nearestStopWalk: '3 min walk',
        metroOrRail: '4 min drive (1.1 km)',
        busStop: '3 min walk (0.3 km)',
        airport: '35 min drive (28 km)',
      },
      breakdown: {
        proximity: 38,
        rapidTransit: 25,
        stopDensity: 17,
        multimodal: 12,
      },
    },
    walkability: {
      score: 86,
      label: "Walker's Paradise",
    },
    transportData: {
      transitScore: 92,
      stations: [
        { name: 'Central Metro Station', mode: 'metro', distance: 0.3, walkMinutes: 4 },
      ],
    },
    amenities: {
      school: [
        { name: 'Delhi Public School', distance: 0.7, walkMinutes: 9 },
      ],
      hospital: [
        { name: 'City Care Hospital', distance: 1.2, walkMinutes: 15 },
      ],
    },
  };

  it('shows loading spinner message while telemetry is fetching', () => {
    render(<TransitScoreCard locationData={null} loading={true} />);
    expect(screen.getByText(/Fetching Live POIs & Transit Score/i)).toBeInTheDocument();
  });

  it('renders Transit & Walkability scores, commute estimates, and expandable POI categories', () => {
    const onRefresh = vi.fn();
    const onFocusMapCategory = vi.fn();

    render(
      <TransitScoreCard
        locationData={mockLocationData}
        onRefresh={onRefresh}
        onFocusMapCategory={onFocusMapCategory}
      />
    );

    expect(screen.getByText("Rider's Paradise")).toBeInTheDocument();
    expect(screen.getByText("Walker's Paradise")).toBeInTheDocument();
    expect(screen.getByText('Central Metro Station')).toBeInTheDocument();

    // Expand Schools & Colleges accordion and trigger map focus callback
    fireEvent.click(screen.getByText('Schools & Colleges'));
    expect(screen.getByText('Delhi Public School')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Plot Schools & Colleges on Map/i }));
    expect(onFocusMapCategory).toHaveBeenCalledWith('school');

    fireEvent.click(screen.getByRole('button', { name: /Refresh Live Data/i }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});
