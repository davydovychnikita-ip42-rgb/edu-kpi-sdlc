import { Link } from 'react-router';
import styles from './SuccessPage.module.css';

function SuccessPage() {
  return (
    <main className={styles.main}>
      <div className="container">
        <h2>Покупка здійснена успішно!</h2>
      </div>
      <div className="container">
        <Link to={'/'}>Повернутися до каталогу</Link>
      </div>
    </main>
  );
}

export default SuccessPage;