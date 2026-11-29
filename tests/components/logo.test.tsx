import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import AboutPage from '@/app/about/page';
import { Logo } from '@/components/brand/Logo';

describe('Logo component & accessibility', () => {
  it('renders standalone mark with accessible name "BreatheWise logo"', () => {
    render(<Logo variant="mark" size={32} />);
    const svg = screen.getByRole('img', { name: 'BreatheWise logo' });
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('width', '32');
    expect(svg).toHaveAttribute('height', '32');
  });

  it('sets aria-hidden="true" when decorative', () => {
    const { container } = render(<Logo variant="mark" decorative />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('renders full variant with decorative mark and live BreatheWise text', () => {
    const { container } = render(<Logo variant="full" size={34} />);
    expect(screen.getByText('BreatheWise')).toBeInTheDocument();
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
  });

  it('passes axe checks on AboutPage containing Logo', async () => {
    const { container } = render(<AboutPage />);
    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});
