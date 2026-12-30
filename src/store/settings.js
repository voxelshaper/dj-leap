import { createSlice } from '@reduxjs/toolkit';

const settings = createSlice({
  name: 'settings',
  initialState: { pinchToGrab: 0.8 },
  reducers: {
    pinchToGrabChanged: (settings, { payload }) => {
      settings.pinchToGrab = payload;
    },
  },
});

export const { pinchToGrabChanged } = settings.actions;
export default settings.reducer;
