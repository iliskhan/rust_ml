//! Differentiable arithmetic, ReLU, 2D matrix multiplication and all-element mean.

use crate::{graph::Operation, Variable};
use rustml_core::{FloatDType, Result, RustMLError};
use rustml_tensor::ops::TensorOps;
use std::ops::{Add, Mul, Sub};

impl<T: FloatDType> Variable<T> {
    /// Element-wise ReLU on available CPU devices, preserving shape and dtype.
    /// The derivative is 1 for positive inputs and 0 for negative inputs and
    /// both signed zeros. NaN inputs remain NaN in the output and derivative;
    /// gradient multiplication otherwise follows IEEE 754. Empty inputs work.
    pub fn relu(&self) -> Result<Self> {
        if self.data().device().kind() != rustml_core::DeviceKind::Cpu
            || !self.data().device().is_available()
        {
            return Err(RustMLError::backend_error(
                "only available CPU devices are supported",
            ));
        }
        let mut data = self.data().clone();
        data.data_mut().mapv_inplace(|value| {
            if value.is_nan() || value > T::zero() {
                value
            } else {
                T::zero()
            }
        });
        let operation = self
            .requires_grad()
            .then(|| Operation::Relu([self.clone()]));
        Ok(Self::from_operation(data, self.requires_grad(), operation))
    }

    /// Multiply two 2D matrices. Vector, batched and broadcast matmul are unsupported.
    pub fn matmul(&self, other: &Self) -> Result<Self> {
        let data = self.data().matmul(other.data())?;
        let requires_grad = self.requires_grad() || other.requires_grad();
        let operation = requires_grad.then(|| Operation::Matmul([self.clone(), other.clone()]));
        Ok(Self::from_operation(data, requires_grad, operation))
    }

    /// Mean of every element, returning a scalar. Empty inputs are rejected.
    /// Floating point values follow IEEE 754, as tensor arithmetic does. The sum
    /// is accumulated in f64 and the mean is rounded to the value's dtype.
    ///
    /// ```
    /// use rustml_autograd::Variable;
    /// let x = Variable::from_vec(vec![2.0_f64, 4.0], [2], true)?;
    /// let mean = x.mean()?;
    /// assert_eq!(mean.item()?, 3.0);
    /// mean.backward()?;
    /// assert_eq!(x.grad().unwrap().data()[[0]], 0.5);
    /// # Ok::<(), rustml_core::RustMLError>(())
    /// ```
    pub fn mean(&self) -> Result<Self> {
        if self.data().numel() == 0 {
            return Err(RustMLError::invalid_shape(
                self.data().shape().dims(),
                "mean requires a nonempty tensor",
            ));
        }
        let count = T::from(self.data().numel()).ok_or_else(|| RustMLError::NumericalError {
            message: "mean element count cannot be represented".into(),
        })?;
        let mut data = self.data().sum_to_shape([])?;
        // A running f32 sum of ones stops growing at 2^24; accumulate in f64.
        let values = self.data().data().iter();
        let sum: f64 = values.map(|v| v.to_f64().unwrap_or(f64::NAN)).sum();
        let mean = T::from(sum / self.data().numel() as f64).unwrap_or_else(T::nan);
        data.data_mut().fill(mean);
        let operation = self
            .requires_grad()
            .then(|| Operation::Mean([self.clone()], count));
        Ok(Self::from_operation(data, self.requires_grad(), operation))
    }
}

impl<T: FloatDType> Sub for &Variable<T> {
    type Output = Result<Variable<T>>;

    fn sub(self, other: Self) -> Self::Output {
        let data = (self.data() - other.data())?;
        let requires_grad = self.requires_grad() || other.requires_grad();
        let operation = requires_grad.then(|| Operation::Sub([self.clone(), other.clone()]));
        Ok(Variable::from_operation(data, requires_grad, operation))
    }
}

impl<T: FloatDType> Add for &Variable<T> {
    type Output = Result<Variable<T>>;

    fn add(self, other: Self) -> Self::Output {
        let data = (self.data() + other.data())?;
        let requires_grad = self.requires_grad() || other.requires_grad();
        let operation = requires_grad.then(|| Operation::Add([self.clone(), other.clone()]));
        Ok(Variable::from_operation(data, requires_grad, operation))
    }
}

impl<T: FloatDType> Mul for &Variable<T> {
    type Output = Result<Variable<T>>;

    fn mul(self, other: Self) -> Self::Output {
        let data = (self.data() * other.data())?;
        let requires_grad = self.requires_grad() || other.requires_grad();
        let operation = requires_grad.then(|| Operation::Mul([self.clone(), other.clone()]));
        Ok(Variable::from_operation(data, requires_grad, operation))
    }
}

impl<T: FloatDType> Add<T> for &Variable<T> {
    type Output = Result<Variable<T>>;

    fn add(self, scalar: T) -> Self::Output {
        self + &Variable::scalar(scalar, false)
    }
}

impl<T: FloatDType> Mul<T> for &Variable<T> {
    type Output = Result<Variable<T>>;

    fn mul(self, scalar: T) -> Self::Output {
        self * &Variable::scalar(scalar, false)
    }
}
