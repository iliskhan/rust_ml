//! Minimal CPU training: [`Linear`], [`mse_loss`] and [`Sgd`].
//!
//! Each forward pass creates a new autograd graph. Drop the loss and predictions
//! before updating parameters: saved graph values and aliases cannot be mutated.
//! Supports floating-point `f32`/`f64` tensors on available CPU devices only.
//! Compose layers directly; seeded initialization needs no global RNG state.
//!
//! ```
//! use rustml_autograd::Variable;
//! use rustml_nn::{mse_loss, Linear, Sgd};
//! let input = Variable::from_vec(vec![-1.0_f64, 0.0, 1.0], [3, 1], false)?;
//! let target = Variable::from_vec(vec![-1.0, 1.0, 3.0], [3, 1], false)?;
//! let mut model = Linear::new(1, 1)?;
//! let optimizer = Sgd::new(0.1)?;
//! for _ in 0..150 {
//!     let prediction = model.forward(&input)?;
//!     let loss = mse_loss(&prediction, &target)?;
//!     loss.backward()?;
//!     drop(loss);
//!     drop(prediction);
//!     for parameter in model.parameters_mut() {
//!         optimizer.step(parameter)?;
//!     }
//! }
//! assert!((model.weight().data().data()[[0, 0]] - 2.0).abs() < 1e-6);
//! assert!((model.bias().data().data()[[0]] - 1.0).abs() < 1e-6);
//! # Ok::<(), rustml_core::RustMLError>(())
//! ```

use rustml_autograd::Variable;
use rustml_core::{DType, FloatDType, Result, RustMLError};
use rustml_tensor::{Shape, Tensor};

/// Affine transform `input @ weight + bias` with trainable leaf parameters.
/// Input is `[batch, in_features]`, weight `[in_features, out_features]`, and
/// bias `[out_features]`. Only 2D inputs are supported.
#[derive(Debug)]
pub struct Linear<T: FloatDType> {
    weight: Variable<T>,
    bias: Variable<T>,
}

impl<T: FloatDType> Linear<T> {
    /// Deterministic zero initialization, sufficient for one affine layer.
    /// Use [`Self::with_seed`] for hidden layers to break neuron symmetry.
    pub fn new(in_features: usize, out_features: usize) -> Result<Self> {
        if in_features == 0 || out_features == 0 {
            return Err(RustMLError::invalid_shape(
                &[in_features, out_features],
                "Linear requires positive feature counts",
            ));
        }
        Self::from_tensors(
            Tensor::try_zeros([in_features, out_features])?,
            Tensor::try_zeros([out_features])?,
        )
    }

    /// Reproducible He-uniform weights and zero bias. Samples from `[-1, 1)` are
    /// scaled by `sqrt(6/in)` in f64, then rounded to the layer's dtype.
    /// Uses fixed SplitMix64 and the top 53 bits per sample; all seeds, including
    /// zero, work. Equal dimensions, seed and dtype produce equal parameters.
    /// Use a different seed for each layer. Small consecutive seeds such as 42 and
    /// 43 are fine; seeds that differ by a small multiple of `0x9e3779b97f4a7c15`
    /// give the same stream shifted by a few weights. This generator is not
    /// cryptographic.
    pub fn with_seed(in_features: usize, out_features: usize, seed: u64) -> Result<Self> {
        let mut layer = Self::new(in_features, out_features)?;
        let bound = (6.0 / in_features as f64).sqrt();
        let mut state = seed;
        for weight in layer.weight.data_mut()?.data_mut().iter_mut() {
            state = state.wrapping_add(0x9e3779b97f4a7c15);
            let mut bits = state;
            bits = (bits ^ (bits >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
            bits = (bits ^ (bits >> 27)).wrapping_mul(0x94d049bb133111eb);
            bits ^= bits >> 31;
            let unit = (bits >> 11) as f64 / (1_u64 << 53) as f64;
            *weight =
                T::from((2.0 * unit - 1.0) * bound).ok_or_else(|| RustMLError::NumericalError {
                    message: "initial weight cannot be represented".into(),
                })?;
        }
        Ok(layer)
    }

    /// Use explicit initial tensors, making independent trainable leaves.
    pub fn from_tensors(weight: Tensor<T>, bias: Tensor<T>) -> Result<Self> {
        let shape = weight.shape();
        if shape.ndim() != 2 || shape.dims().contains(&0) {
            return Err(RustMLError::invalid_shape(
                shape.dims(),
                "Linear weight must be a nonempty 2D matrix",
            ));
        }
        if bias.shape().dims() != [shape.dims()[1]] {
            return Err(RustMLError::dimension_mismatch(
                Shape::new(vec![shape.dims()[1]]),
                bias.shape(),
            ));
        }
        weight.ensure_cpu()?;
        bias.ensure_cpu()?;
        Ok(Self {
            weight: Variable::new(weight, true),
            bias: Variable::new(bias, true),
        })
    }

    /// Compute `input @ weight + bias` for an input of shape `[batch, in_features]`.
    pub fn forward(&self, input: &Variable<T>) -> Result<Variable<T>> {
        if let [features, _] = *self.weight.data().shape().dims() {
            let shape = input.data().shape();
            if shape.ndim() != 2 || shape.dims()[1] != features {
                return Err(RustMLError::dimension_mismatch(
                    format!("Linear input [batch, {features}]"),
                    shape,
                ));
            }
        }
        &input.matmul(&self.weight)? + &self.bias
    }

    /// Borrow the weight, shape `[in_features, out_features]`.
    pub fn weight(&self) -> &Variable<T> {
        &self.weight
    }

    /// Borrow the bias, shape `[out_features]`.
    pub fn bias(&self) -> &Variable<T> {
        &self.bias
    }

    /// Borrow both parameters without creating shared Variable aliases.
    pub fn parameters_mut(&mut self) -> [&mut Variable<T>; 2] {
        [&mut self.weight, &mut self.bias]
    }

    /// Clear accumulated gradients, for example before accumulating a new batch.
    pub fn zero_grad(&self) {
        self.weight.zero_grad();
        self.bias.zero_grad();
    }
}

/// Mean squared error over all elements. Shapes must match exactly; target
/// broadcasting is rejected to avoid accidental all-pairs losses. Empty losses
/// are rejected by [`Variable::mean`]. Both operands may track gradients.
pub fn mse_loss<T: FloatDType>(
    prediction: &Variable<T>,
    target: &Variable<T>,
) -> Result<Variable<T>> {
    if prediction.data().shape() != target.data().shape() {
        return Err(RustMLError::dimension_mismatch(
            prediction.data().shape(),
            target.data().shape(),
        ));
    }
    let difference = (prediction - target)?;
    (&difference * &difference)?.mean()
}

/// Stateless SGD with a finite, positive learning rate. Each call updates one
/// uniquely owned leaf using its accumulated gradient, then clears that gradient.
/// Drop all graphs and aliases first. Rejected steps leave this parameter intact;
/// a loop over parameters is not a transactional multi-parameter update.
#[derive(Debug)]
pub struct Sgd<T: FloatDType> {
    learning_rate: T,
}

impl<T: FloatDType> Sgd<T> {
    /// Create an optimizer; a nonfinite or nonpositive learning rate is an error.
    pub fn new(learning_rate: T) -> Result<Self> {
        if !DType::is_finite(&learning_rate) || learning_rate <= T::zero() {
            return Err(RustMLError::NumericalError {
                message: "SGD requires a finite, positive learning rate".into(),
            });
        }
        Ok(Self { learning_rate })
    }

    /// Apply `parameter -= learning_rate * gradient`. Missing gradients,
    /// nonfinite updates, shared leaves and operation results are errors.
    pub fn step(&self, parameter: &mut Variable<T>) -> Result<()> {
        let gradient = parameter
            .grad()
            .ok_or_else(|| RustMLError::invalid_state("SGD parameter has no gradient"))?;
        if gradient.shape() != parameter.data().shape() {
            return Err(RustMLError::dimension_mismatch(
                parameter.data().shape(),
                gradient.shape(),
            ));
        }
        let delta = (&gradient * &Tensor::scalar(self.learning_rate))?;
        let updated = (parameter.data() - &delta)?;
        if updated.data().iter().any(|value| !DType::is_finite(value)) {
            return Err(RustMLError::NumericalError {
                message: "SGD update must be finite".into(),
            });
        }
        *parameter.data_mut()? = updated;
        Ok(())
    }
}
