import stylesAuth from '../Auth.module.css';
import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router";
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { login, setInitialAuth } from '../authSlice';

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const errorMessage = useAppSelector((state) => state.auth.error);

  const handleLogin = async () => {
    const result = await dispatch(login({ email, password })) as { error: object };
    if (result.error !== undefined) {
      return;
    }
    navigate('/');
  }

  useEffect(() => {
    dispatch(setInitialAuth());
  }, []);

  return (
    <div className={stylesAuth.form}>
      <h1>
        Вхід
      </h1>
      <p className={stylesAuth.errorMessage}>{errorMessage}</p>
      <form onSubmit={(event) => {event.preventDefault()}}>
        <div className={stylesAuth.inputWrapper}>
          <label htmlFor='emailInput'>Електронна пошта</label>
          <input type='email' id='emailInput' value={email} onChange={(e) => {setEmail(e.target.value)}}></input>
        </div>
        <div className={stylesAuth.inputWrapper}>
          <label htmlFor='passwordInput'>Пароль</label>
          <input type='password' id='passwordInput' value={password} onChange={(e) => {setPassword(e.target.value)}}></input>
        </div>
      </form>
      <div className={stylesAuth.actionWrapper}>
        <button onClick={handleLogin}>
          Увійти
        </button>
      </div>
      <p className={stylesAuth.otherWrapper}>
        Немає акаунту? <NavLink to='/register'>Зареєструватися</NavLink>
      </p>
    </div>
  );
}

export default Login;