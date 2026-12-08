import { useState } from "react";
import MessageInput from "./MessageInput";

interface SendMessageProps {
  receiverId: string,
}

function SendMessage({ receiverId }: SendMessageProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDisabled, setIsDisabled] = useState(false);


  const handleToggle = () => {
    setIsDisabled(true);
    setIsExpanded(!isExpanded);
    setTimeout(() => {
      setIsDisabled(false);
    }, 100);
  };

  return (
    <>
      <button
        onClick={handleToggle}
        disabled={isDisabled}
        style={{fontSize: '1em', padding: '0.2rem 0.4rem', borderRadius: '0', marginRight: '1rem'}}
      >{isExpanded ? 'Сховати' : 'Написати продавцю'}</button>
      {isExpanded && (
        <MessageInput receiverId={receiverId} />
      )}
    </>
  );
}

export default SendMessage;