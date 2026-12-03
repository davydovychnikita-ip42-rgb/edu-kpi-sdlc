import { useNavigate } from 'react-router';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { logout } from '../Auth/authSlice';
import styles from './Profile.module.css';

function Profile () {
  const dispatch = useAppDispatch();

  const user = useAppSelector((state) => state.auth.user);

  const navigate = useNavigate();

  const handleLogout = () => {
    dispatch(logout());
  }

  return (
    <main>
      <div className='container'>
        <h2>Профіль</h2>
      </div>
      <div className='container'>
        <div className={styles.fieldInfo}>
          <h3>Електронна пошта</h3>
          <p>{user?.email}</p>
        </div>
        <div className={styles.fieldInfo}>
          <h3>Повне ім'я</h3>
          <p>{user?.fullName ?? 'Невідомо'}</p>
        </div>
        <div className={styles.fieldInfo}>
          <h3>Номер телефону</h3>
          <p>{user?.phone ?? 'Невідомо'}</p>
        </div>
      </div>
      <div className='container'>
        <button onClick={() => {navigate('./storefront')}}>
          Переглянути власну вітрину
        </button>
      </div>
      <div className='container'>
        <button onClick={handleLogout}>
          Вийти
        </button>
      </div>
    </main>
  );
}

export default Profile;