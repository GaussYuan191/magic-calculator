// src/App.tsx
import React, { useState, useRef, useMemo, useEffect } from 'react';
import './index.less'
type Mode = 'normal' | 'ready' | 'step2_done' | 'magic';

const App: React.FC = () => {
  // 平台检测
  const [isIOS, setIsIOS] = useState(true);
  useEffect(() => {
    const ios = /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(ios);
  }, []);

  // 核心状态
  const [display, setDisplay] = useState('0');
  const [currentInput, setCurrentInput] = useState('0');
  const [prevOperand, setPrevOperand] = useState<number | null>(null);
  const [pendingOp, setPendingOp] = useState<string | null>(null);
  const [shouldReset, setShouldReset] = useState(false);
  const [mode, setMode] = useState<Mode>('normal');
  const [magicNumber, setMagicNumber] = useState<number | null>(null);
  const [step2Result, setStep2Result] = useState<number | null>(null);
  const [diffString, setDiffString] = useState('');
  const [diffIndex, setDiffIndex] = useState(0);
  const [magicEqualEnabled, setMagicEqualEnabled] = useState(false);

  // 引用：用于双击/三击检测
  const pendingMagicCandidateRef = useRef<number | null>(null);
  const acTimestampsRef = useRef<number[]>([]);
  const lastACTimeRef = useRef<number>(0);
  const maxCalculatorLength:number = 14; // 计算器最大长度
  // 同步 currentInput 到 display（非魔术模式下）
  useEffect(() => {
    if (mode !== 'magic') {
      setDisplay(currentInput);
    }
  }, [currentInput, mode]);

  // 重置所有魔术状态（连续三次AC调用）
  const terminateMagic = () => {
    setMagicNumber(null);
    setStep2Result(null);
    setDiffString('');
    setDiffIndex(0);
    setMagicEqualEnabled(false);
    pendingMagicCandidateRef.current = null;

    setMode('normal');
    setCurrentInput('0');
    setPrevOperand(null);
    setPendingOp(null);
    setShouldReset(false);
  };

  // 退出魔术模式但保留magicNumber/step2Result
  const exitMagicMode = () => {
    setMode('normal');
    setDiffString('');
    setDiffIndex(0);
    setMagicEqualEnabled(false);
  };

  // 普通计算器逻辑
  const inputDigit = (digit: string) => {
    setCurrentInput(prev => {
      let base = shouldReset ? '0' : prev;
      if (digit === '.' && base.includes('.')) return base;
      if (base === '0' && digit !== '.') return digit;
      return base + digit;
    });
    setShouldReset(false);
  };

  const clearAll = () => {
    setCurrentInput('0');
    setPrevOperand(null);
    setPendingOp(null);
    setShouldReset(false);
  };

  const toggleSign = () => {
    setCurrentInput(prev => (parseFloat(prev) * -1).toString());
  };

  const percent = () => {
    setCurrentInput(prev => (parseFloat(prev) / 100).toString());
  };

  // 唯一计算函数
  const calculate = () => {
    if (pendingOp === null || prevOperand === null) return;

    const curr = parseFloat(currentInput);
    let result: number | string;
    switch (pendingOp) {
      case 'add':
        result = prevOperand + curr;
        break;
      case 'subtract':
        result = prevOperand - curr;
        break;
      case 'multiply':
        result = prevOperand * curr;
        break;
      case 'divide':
        result = curr === 0 ? '错误' : prevOperand / curr;
        break;
      default:
        return;
    }

    if (result === '错误') {
      setCurrentInput('错误');
      setDisplay('错误');
      setPrevOperand(null);
      setPendingOp(null);
      setShouldReset(true);
      return;
    }

    result = Math.round((result as number) * 100000000) / 100000000;
    const resultStr = result.toString();
    setCurrentInput(resultStr);
    setPrevOperand(null);
    setPendingOp(null);
    setShouldReset(true);

    // 魔术模式第二步检测
    if (mode === 'ready') {
      setStep2Result(parseFloat(resultStr));
      setMode('step2_done');
    }
  };

  const handleOperator = (op: string) => {
    if (pendingOp !== null && !shouldReset) {
      calculate();
    }
    setPrevOperand(parseFloat(currentInput));
    setPendingOp(op);
    setShouldReset(true);
  };

  // 魔术核心
  const magicRevealNext = () => {
    if (mode !== 'magic') return;
    if (!diffString) return;

    if (diffIndex < diffString.length) {
      const newIndex = diffIndex + 1;
      setDiffIndex(newIndex);
      const partial = diffString.substring(0, newIndex);
      setDisplay(partial);

      if (newIndex === diffString.length) {
        setMagicEqualEnabled(true);
      } else {
        setMagicEqualEnabled(false);
      }
    }
  };

  const magicEqual = () => {
    if (mode !== 'magic' || !magicEqualEnabled) return;
    if (magicNumber !== null) {
      setDisplay(magicNumber.toString());
      setCurrentInput(magicNumber.toString()); // 同步当前输入，保持状态一致
      exitMagicMode();
    }
  };

  // 按钮事件处理
  const handleButtonClick = (action: string, value?: string) => {
    if (action === 'digit' && display.length === maxCalculatorLength) return;
    console.log('Button clicked:', action, value, display);
    // AC 按钮特殊处理
    if (action === 'ac') {
      const now = Date.now();

      // 三连 AC 检测
      acTimestampsRef.current.push(now);
      acTimestampsRef.current = acTimestampsRef.current.filter(t => now - t < 1500);
      if (acTimestampsRef.current.length >= 3) {
        terminateMagic();
        acTimestampsRef.current = [];
        return;
      }

      // 双击 AC 检测（仅在 normal 模式下）
      if (pendingMagicCandidateRef.current !== null && (now - lastACTimeRef.current < 500) && mode === 'normal') {
        setMagicNumber(pendingMagicCandidateRef.current);
        setMode('ready');
        pendingMagicCandidateRef.current = null;
        clearAll(); // 清屏为0
        lastACTimeRef.current = now;
        return;
      }

      // 普通 AC：保存候选（如果当前显示有效）
      if (display !== '0' && display !== '错误' && mode === 'normal') {
        pendingMagicCandidateRef.current = parseFloat(display);
      } else {
        pendingMagicCandidateRef.current = null;
      }
      clearAll();

      // 如果在魔术模式下按 AC，重置展示
      if (mode === 'magic') {
        setDiffIndex(0);
        setMagicEqualEnabled(false);
        setDisplay('0');
      }

      lastACTimeRef.current = now;
      return;
    }

    // 魔术模式下，除 AC 外所有按钮触发逐位显示
    if (mode === 'magic') {
      if (action === 'equals') {
        if (magicEqualEnabled) {
          magicEqual();
        } else {
          magicRevealNext();
        }
      } else {
        magicRevealNext();
      }
      return;
    }

    // 非魔术模式，任何非AC操作清除双击候选
    if (action !== 'ac' && mode === 'normal') {
      pendingMagicCandidateRef.current = null;
    }

    // 普通功能分发
    switch (action) {
      case 'plusminus':
        toggleSign();
        break;
      case 'percent':
        percent();
        break;
      case 'digit':
        if (value) inputDigit(value);
        break;
      case 'add':
      case 'subtract':
      case 'multiply':
      case 'divide':
        // 检测是否进入魔术模式：在 STEP2_DONE 状态下按加号
        if (action === 'add' && mode === 'step2_done') {
          if (magicNumber !== null && step2Result !== null) {
            const diff = magicNumber - step2Result;
            setDiffString(diff.toString());
            setDiffIndex(0);
            setMagicEqualEnabled(false);
            setDisplay('0');
            setMode('magic');
            return;
          } else {
            setMode('normal');
          }
        }
        handleOperator(action);
        break;
      case 'equals':
        calculate();
        break;
      default:
        break;
    }
  };

  // 动态提示文本
  const hintText = useMemo(() => {
    if (mode === 'magic') return '🔮 魔术模式：点击任意键(除AC)逐位显示 最后以=结束';
    if (mode === 'ready') {
      return magicNumber !== null
        ? `🎯 魔术数 ${magicNumber} 已记录，请输入4位数+5位数=`
        : '🎯 魔术数已记录，请输入4位数+5位数=';
    }
    if (mode === 'step2_done') return '✅ 请按 + 进入魔术';
    return '✨ 双击AC记录魔术数，然后 4位数+5位数= ，再按+开始表演';
  }, [mode, magicNumber]);

  return (
    <div className={`calculator ${isIOS ? 'ios' : 'android'}`}>
      <div className="display">{display}</div>
      <div className="buttons">
        <button className="btn function" onClick={() => handleButtonClick('ac')}>AC</button>
        <button className="btn function" onClick={() => handleButtonClick('plusminus')}>+/-</button>
        <button className="btn function" onClick={() => handleButtonClick('percent')}>%</button>
        <button className="btn operator" onClick={() => handleButtonClick('divide')}>÷</button>

        <button className="btn" onClick={() => handleButtonClick('digit', '7')}>7</button>
        <button className="btn" onClick={() => handleButtonClick('digit', '8')}>8</button>
        <button className="btn" onClick={() => handleButtonClick('digit', '9')}>9</button>
        <button className="btn operator" onClick={() => handleButtonClick('multiply')}>×</button>

        <button className="btn" onClick={() => handleButtonClick('digit', '4')}>4</button>
        <button className="btn" onClick={() => handleButtonClick('digit', '5')}>5</button>
        <button className="btn" onClick={() => handleButtonClick('digit', '6')}>6</button>
        <button className="btn operator" onClick={() => handleButtonClick('subtract')}>−</button>

        <button className="btn" onClick={() => handleButtonClick('digit', '1')}>1</button>
        <button className="btn" onClick={() => handleButtonClick('digit', '2')}>2</button>
        <button className="btn" onClick={() => handleButtonClick('digit', '3')}>3</button>
        <button className="btn operator" onClick={() => handleButtonClick('add')}>+</button>

        <button className="btn zero" onClick={() => handleButtonClick('digit', '0')}>0</button>
        <button className="btn" onClick={() => handleButtonClick('digit', '.')}>.</button>
        <button
          className={`btn equal operator ${mode === 'magic' && !magicEqualEnabled ? 'disabled' : ''}`}
          onClick={() => handleButtonClick('equals')}
        >=</button>
      </div>
      <div className="magic-hint">{hintText}</div>
    </div>
  );
};

export default App;