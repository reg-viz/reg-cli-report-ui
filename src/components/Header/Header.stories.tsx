import type { Meta, StoryObj } from '@storybook/react-vite';
import { action } from 'storybook/actions';
import { Header } from './';

type Component = typeof Header;
type Story = StoryObj<Component>;

export default {
  component: Header,
  args: {
    variant: 'changed',
    title: 'atoms/reg-suit-component.png',
    current: 2,
    max: 302,
    titleId: 'viewer-title',
    markersSwitch: 'enabled',
    markersEnabled: true,
    onRequestClose: action('onRequestClose') as any,
    onMarkersToggle: action('onMarkersToggle') as any,
  },
} satisfies Meta<Component>;

export const Overview: Story = {};
