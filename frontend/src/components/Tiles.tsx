import React from 'react';
import { Model } from '../three/Model';
import type { ModelName } from '../three/models';

export interface Tile<T extends string> {
  value: T;
  label: string;
  model: ModelName;
  accent: string;
  count?: number | string;
}

interface TilesProps<T extends string> {
  /** Says what is being chosen. */
  label: string;
  showLabel?: boolean;
  name: string;
  options: readonly Tile<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** A choice between a few things, each shown as a small 3D object. */
export const Tiles = <T extends string>({ label, showLabel, name, options, value, onChange }: TilesProps<T>) => (
  <fieldset className="tiles">
    <legend className={showLabel ? 'field__label' : 'unseen'}>{label}</legend>
    <div>
      {options.map((option) => (
        <label key={option.value} className="tile" data-model-area>
          <input type="radio" className="unseen" name={name} checked={value === option.value} onChange={() => onChange(option.value)} />
          <Model name={option.model} accent={option.accent} size={46} active={value === option.value} />
          <span>{option.label}</span>
          {option.count !== undefined && <strong>{option.count}</strong>}
        </label>
      ))}
    </div>
  </fieldset>
);
