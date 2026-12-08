import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../../app/hooks";
import { getDialogsAll } from "./chatSlice";
import { cropText } from "../../utils/utils";
import styles from './Chat.module.css';
import { useNavigate } from "react-router";

function Dialogs() {
  const dialogs = useAppSelector((state) => state.chat.dialogs);
  const userId = useAppSelector((state) => state.auth.user?.id);
  
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(getDialogsAll());
  }, []);

  const navigate = useNavigate();

  const handleOpenChat = (peerId: string) => {
    navigate(`peer/${peerId}`);
  };

  return (
    <main>
      <div className="container">
        <h2>Чати</h2>
      </div>
      {dialogs.length > 0 ?
        dialogs.map((dialog) => {
          return (
            <div className="container" key={dialog.peerId}>
              <div className={styles.chatItem} onClick={() => {handleOpenChat(dialog.peerId)}}>
                <div className={styles.info}>
                  <h3 className={styles.peerName}>{dialog.peerName}</h3>
                </div>
                <div className={styles.lastMessageWrapper}>
                  <h3>Останнє повідомлення</h3>
                  <p>{dialog.lastMessage.senderId === userId && 'Ви: '}{cropText(dialog.lastMessage.messageText, 50)}</p>
                </div>
              </div>
            </div>
          )
        }) :
        <div className="container">
          <h3>Немає жодного чату</h3>
        </div>
      }
    </main>
  );
}

export default Dialogs;