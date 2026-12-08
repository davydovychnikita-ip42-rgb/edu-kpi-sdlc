import { useEffect, useState } from "react";
import { http } from "../../app/api/http";

type Branch = { city: string, name: string };

interface AddressPickerProps {
  value: string,
  inputClass: string,
  onChange: (address: string) => void,
}

// Вибір відділення «Нової Пошти» (імітація) з ручним введенням як запасним варіантом
function AddressPicker({ value, inputClass, onChange }: AddressPickerProps) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [isManual, setIsManual] = useState(false);
  const [isUnavailable, setIsUnavailable] = useState(false);

  useEffect(() => {
    const switchToManual = () => {
      setIsUnavailable(true);
      setIsManual(true);
    };
    http<{ manualDeliveryInput: boolean, branches: Branch[] }>('/delivery/branches')
      .then((result) => {
        if (result.manualDeliveryInput) {
          switchToManual();
          return;
        }
        setBranches(result.branches);
      })
      .catch(switchToManual);
  }, []);

  const toggleManual = () => {
    setIsManual(!isManual);
    onChange('');
  };

  return (
    <>
      {isUnavailable && <p className='errorMessage'>Сервіс «Нової Пошти» недоступний, введіть адресу вручну.</p>}
      <div className='inputWrapper'>
        <label htmlFor='addressInput'>{isManual ? 'Адреса доставки' : 'Відділення «Нової Пошти»'}</label>
        {isManual ?
          <input className={inputClass} type='text' placeholder='Введіть адресу доставки...' id='addressInput' value={value} onChange={(e) => {onChange(e.target.value)}}></input> :
          <select className={inputClass} id='addressInput' value={value} onChange={(e) => {onChange(e.target.value)}}>
            <option value=''>Оберіть відділення...</option>
            {branches.map((branch) => {
              const address = `${branch.city}, ${branch.name}`;
              return <option key={address} value={address}>{address}</option>
            })}
          </select>
        }
      </div>
      {!isUnavailable &&
        <label>
          <input type='checkbox' checked={isManual} onChange={toggleManual}></input> Ввести адресу вручну
        </label>
      }
    </>
  );
}

export default AddressPicker;
