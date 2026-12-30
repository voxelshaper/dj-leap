import { configureStore } from '@reduxjs/toolkit';
import objects from './objects.js';
import sensor from './sensor.js';
import settings from './settings.js';

export const store = configureStore({ reducer: { sensor, objects, settings } });
