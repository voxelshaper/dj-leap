import { createSlice } from '@reduxjs/toolkit';

export const OBJECTS = [
  { id: 'record', name: 'Disco' },
  { id: 'cube', name: 'Cubo' },
  { id: 'ring', name: 'Anel' },
];

const initialState = {
  selected: 'record',
  held: [],
  resets: 0, // the scene puts everything back in place when this changes
  items: {
    record: { color: '#ffc53d', size: 1, spin: 0.25 },
    cube: { color: '#f2f4ff', size: 1, spin: 0 },
    ring: { color: '#0f9d76', size: 1, spin: 0 },
  },
};

const objects = createSlice({
  name: 'objects',
  initialState,
  reducers: {
    objectSelected: (objects, { payload: id }) => {
      objects.selected = id;
    },
    /** `payload` lists the ids in the hands, the most recently grabbed last. */
    heldChanged: (objects, { payload: held }) => {
      const grabbed = held.findLast((id) => !objects.held.includes(id));
      if (grabbed) objects.selected = grabbed;
      objects.held = held;
    },
    objectChanged: (objects, { payload: { id, ...changes } }) => {
      Object.assign(objects.items[id], changes);
    },
    objectsReset: (objects) => {
      objects.items = initialState.items;
      objects.resets += 1;
    },
  },
});

export const { objectSelected, heldChanged, objectChanged, objectsReset } = objects.actions;
export default objects.reducer;
