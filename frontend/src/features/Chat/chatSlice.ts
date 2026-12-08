import { createAsyncThunk, createSlice, isAnyOf, type PayloadAction } from "@reduxjs/toolkit";
import type { DialogType, MessageType } from "../../types/chatTypes";
import { http } from "../../app/api/http";
import type { RequestStatus } from "../../types/types";
import { ParseErrorMessage } from "../../utils/utils";

interface ChatState {
  dialogs: DialogType[],
  displayedMessages: MessageType[],
  currentDialog: DialogType | null,
  status: RequestStatus,
  error: string | null,
}

export const getDialogsAll = createAsyncThunk('chat/dialogsAll', () => {
  return http<{ status: string, data: DialogType[] }>('/chat/dialogs');
});
export const getDialog = createAsyncThunk('chat/dialog', (data: { peerId: string, orderId?: number, offset?: number }) => {
  const offset = data.offset ?? 0;
  return http<{ status: string, data: MessageType[] }>(`/chat/dialogs/${data.peerId}?offset=${offset}${data.orderId !== undefined && `&orderId=${data.orderId}`}`);
});

const initialState: ChatState = {
  dialogs: [],
  displayedMessages: [],
  currentDialog: null,
  status: 'idle',
  error: null,
}

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    openChat: (state, action: PayloadAction<{ peerId: string }>) => {
      const dialog = state.dialogs.find((dialog) => dialog.peerId === action.payload.peerId);
      if (!dialog) {
        return;
      }
      state.currentDialog = dialog;
    },
    addNewMessage: (state, action: PayloadAction<MessageType>) => {
      state.displayedMessages = [...state.displayedMessages, action.payload];
    },
    setInitialChat: (state) => {
      state.currentDialog = initialState.currentDialog;
      state.dialogs = initialState.dialogs;
      state.displayedMessages = initialState.displayedMessages;
      state.error = initialState.error;
      state.status = initialState.status;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(getDialogsAll.fulfilled, (state, action) => {
        state.dialogs = action.payload.data;
      })
      .addCase(getDialog.fulfilled, (state, action) => {
        state.displayedMessages = action.payload.data;
      })

      .addMatcher(
        isAnyOf(
          getDialogsAll.fulfilled, getDialog.fulfilled,
        ), (state) => {
          state.status = 'suceeded';
        },
      )
      .addMatcher(
        isAnyOf(
          getDialogsAll.pending, getDialog.pending,
        ), (state) => {
          state.status = 'loading';
          state.error = null;
        },
      )
      .addMatcher(
        isAnyOf(
          getDialogsAll.rejected, getDialog.rejected,
        ), (state, action) => {
          state.status = 'failed';
          state.error = action.error.message ? ParseErrorMessage(action.error.message) : 'Помилка';
        },
      )
  },
});

export const { openChat, addNewMessage, setInitialChat } = chatSlice.actions;
export default chatSlice.reducer;