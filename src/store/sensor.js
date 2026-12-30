import { createSlice } from '@reduxjs/toolkit';

/** What the sensor is doing. The hands themselves arrive ~110 times a second and stay out of Redux: see hands.js. */
const sensor = createSlice({
  name: 'sensor',
  initialState: { state: 'connecting', source: null, device: null, handCount: 0, readingsPerSecond: 0 },
  reducers: {
    statusReceived: (sensor, { payload }) => {
      sensor.state = payload.state;
      sensor.source = payload.source ?? null;
      sensor.device = payload.device ?? null;
    },
    readingsMeasured: (sensor, { payload }) => {
      sensor.handCount = payload.handCount;
      sensor.readingsPerSecond = payload.readingsPerSecond;
    },
  },
});

export const { statusReceived, readingsMeasured } = sensor.actions;
export default sensor.reducer;
