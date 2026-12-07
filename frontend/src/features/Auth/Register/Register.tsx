import { useState } from 'react';
import stylesAuth from '../Auth.module.css';
import { Link, useNavigate } from 'react-router';
import { useAppDispatch } from '../../../app/hooks';
import { login, register } from '../authSlice';

function Register () {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordRepeat, setPasswordRepeat] = useState('');

  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const handleRegister = async () => {
    if (password !== passwordRepeat) {
      return;
    }
    await dispatch(register({ email, password, fullName, phone }));
    await dispatch(login({ email, password }));
    navigate('/');
  }

  return (
    <div className={stylesAuth.form}>
    {/* <div className={stylesAuth.form}> */}
      <h1>Реєстрація</h1>
      <form onSubmit={(event) => {event.preventDefault()}}>
        <div className={stylesAuth.inputWrapper}>
          <label htmlFor='nameInput'>Повне ім'я</label>
          <input type='name' id='nameInput' value={fullName} onChange={(e) => {setFullName(e.target.value)}}></input>
        </div>
        <div className={stylesAuth.inputWrapper}>
          <label htmlFor='phoneInput'>Номер телефону</label>
          <input type='phone' id='phoneInput' value={phone} onChange={(e) => {setPhone(e.target.value)}}></input>
        </div>
        <div className={stylesAuth.inputWrapper}>
          <label htmlFor='emailInput'>Електронна пошта</label>
          <input type='email' id='emailInput' value={email} onChange={(e) => {setEmail(e.target.value)}}></input>
        </div>
        <div className={stylesAuth.inputWrapper}>
          <label htmlFor='passwordInput'>Пароль</label>
          <input type='password' id='passwordInput' value={password} onChange={(e) => {setPassword(e.target.value)}}></input>
        </div>
        <div className={stylesAuth.inputWrapper}>
          <label htmlFor='passwordRepeatInput'>Підтвердження пароля</label>
          <input type='password' id='passwordRepeatInput' value={passwordRepeat} onChange={(e) => {setPasswordRepeat(e.target.value)}}></input>
        </div>
      </form>
      <div className={stylesAuth.actionWrapper}>
        <button onClick={handleRegister}>
          Зареєструватися
        </button>
      </div>
      <p className={stylesAuth.otherWrapper}>
        Маєте акаунт? <Link to='/login'>Увійти</Link>
      </p>
    </div>
  );
}

export default Register;