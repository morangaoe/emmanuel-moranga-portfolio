import type { JSX, ReactNode } from 'react';

type Props<T> = (props: T) => JSX.Element;

export const Panel: Props<{ title?: ReactNode; note?: ReactNode; action?: ReactNode; children?: ReactNode; className?: string }>;
export const Slider: Props<{ label: string; hint?: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; format?: (v: number) => ReactNode }>;
export const Toggle: Props<{ label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }>;
export const Choices: <T extends string>(props: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) => JSX.Element;
export const Status: Props<{ tone?: 'good' | 'warn' | 'bad' | 'idle'; children?: ReactNode }>;
export const CopyButton: Props<{ text: string; label?: string }>;
export const Artifact: Props<{ title: string; note?: string; name: string; text: string; children?: ReactNode }>;
export const pct: (v: number, digits?: number) => string;
