import { useState } from "react";
import { useAppDispatch } from "../../app/hooks";
import styles from './Chat.module.css';
import { socket } from "../../main";
import type { MessageType } from "../../types/chatTypes";
import { addNewMessage } from "./chatSlice";
import { TOKEN_LOCAL_STORAGE_NAME } from "../../app/api/http";

interface MessageInputProps {
  receiverId: string,
}

function MessageInput ({ receiverId }: MessageInputProps) {
  const [message, setMessage] = useState('');

  const dispatch = useAppDispatch();

  const handleSendMessage = () => {
    if (!message) {
      return;
    }
    console.log('sending message', { receiverId, messageText: message }, localStorage.getItem(TOKEN_LOCAL_STORAGE_NAME))
    socket.emit('chat:send', { receiverId, messageText: message }, (response: { status: string, data: MessageType }) => {
      console.log(response);
      const potentialError = response as unknown as { status: string, code: string, message: string };
      if (potentialError.status === 'error') {
        console.log(potentialError.message);
        return;
      }
      dispatch(addNewMessage(response.data));
    });
    setMessage('');
  };

  const handleEnterKeySendMessage = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter') {
      handleSendMessage();
    }
  }

  return (
    <>
      <textarea
        className={styles.sendInput}
        value={message}
        onChange={(event) => {setMessage(event.target.value)}}
        onKeyDown={handleEnterKeySendMessage}
      ></textarea>
      <button className={styles.sendButton} onClick={handleSendMessage}>Надіслати</button>
    </>
  );
}

export default MessageInput;