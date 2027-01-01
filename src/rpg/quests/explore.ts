import type { RegionId } from '../core/types';
import type { MapMarker } from './index';
export const initExplore = () => undefined as void;
export const updateExplore = (_dt: number) => undefined as void;
export const markersExplore = (): MapMarker[] => [];
export const lorePages = (): { id: string; title: string; text: string; found: boolean; region: RegionId }[] => [];
