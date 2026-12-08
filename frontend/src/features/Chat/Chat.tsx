import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { getDialog, getDialogsAll, openChat } from "./chatSlice";
import styles from './Chat.module.css';
import { useParams } from "react-router";
import MessageInput from "./MessageInput";

function Chat() {
  const chatParams = useParams();
  const messages = useAppSelector((state) => state.chat.displayedMessages);
  const userId = useAppSelector((state) => state.auth.user?.id);
  const currentChat = useAppSelector((state) => state.chat.currentDialog);
  const areChatsEmpty = useAppSelector((state) => state.chat.dialogs.length === 0);

  const dispatch = useAppDispatch();
  
  const loadDialogs = async () => {
    if (!chatParams || !chatParams.peerId) {
      return;
    }
    if (areChatsEmpty) {
      await dispatch(getDialogsAll());
    }
    await dispatch(getDialog({ peerId: chatParams.peerId }));
    dispatch(openChat({ peerId: chatParams.peerId }));
  }

  useEffect(() => {
    loadDialogs();
  }, []);

  return (
    <main>
      <div className="container">
        <h2>Чат з {currentChat !== null ? currentChat.peerName : 'Невідомо'}</h2>
      </div>
      <div className={styles.chatContainer}>
        {messages.filter((message) => message?.senderId === chatParams.peerId || message?.receiverId === chatParams.peerId).map((message) => {
          return message !== undefined && (
            <div key={message.id} className={`${styles.message} ${userId !== undefined && message !== undefined && message.senderId === userId ? styles.own : ''}`}>
              <h4>{message.senderName ?? (message.senderId === chatParams.peerId ? currentChat?.peerName : '')}{userId !== undefined && message.senderId === userId ? ' (Ви)' : ''}</h4>
              <p>{message.messageText}</p>
            </div>
          )
        })}
        {chatParams.peerId &&
          <div className={styles.inputContainer}>
            <MessageInput receiverId={chatParams.peerId} />
          </div>
        }
      </div>
    </main>
  );
}

export default Chat;