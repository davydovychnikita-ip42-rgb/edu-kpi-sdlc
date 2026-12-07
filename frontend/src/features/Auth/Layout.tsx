import { useEffect } from 'react';
import { useAppSelector } from '../../app/hooks';
import styles from './Layout.module.css';
import { Outlet, useNavigate } from "react-router";

function Layout () {
  const isLoggedIn = useAppSelector((state) => state.auth.isLoggedIn);

  const navigate = useNavigate();

  useEffect(() => {
    if (isLoggedIn) {
      navigate('/');
    }
  }, [isLoggedIn]);

  return (
    <main className={styles.main}>
      <Outlet />
    </main>
  );
}

export default Layout;