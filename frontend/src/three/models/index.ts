import * as agents from './agents';
import * as things from './things';

export const MODELS = {
  resume: agents.resume,
  magnifier: agents.magnifier,
  compass: agents.compass,
  rocket: agents.rocket,
  cabinet: agents.cabinet,
  puzzle: agents.puzzle,
  globe: agents.globe,
  stairs: things.stairs,
  climb: things.climb,
  guide: things.guide,
  lock: things.lock,
  pass: things.pass,
  envelope: things.envelope,
  briefcase: things.briefcase,
  plane: things.plane,
  talk: things.talk,
  medal: things.medal,
  trophy: things.trophy,
  coins: things.coins,
  check: things.check,
  alert: things.alert,
  info: things.info,
  bulb: things.bulb,
  target: things.target,
  route: things.route,
  gauge: things.gauge,
  laptop: things.laptop,
  chip: things.chip,
  tower: things.tower,
  door: things.door,
  sky: things.sky,
};

export type ModelName = keyof typeof MODELS;
export type { ModelFactory, ModelFrame, ModelInstance, ModelState } from './types';
