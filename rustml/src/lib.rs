//! Educational CPU tensors, automatic differentiation and minimal training.
//!
//! This crate re-exports the main types of the `rustml-*` workspace crates.
//! [`Tensor`] stores numbers, [`Variable`] also records a graph and computes
//! gradients, and [`Linear`], [`mse_loss`] and [`Sgd`] train small models.
//!
//! ```
//! use rustml::Variable;
//!
//! let x = Variable::scalar(2.0_f64, true);
//! let y = (&(&x * &x)? + 3.0)?;
//! y.backward()?;
//! assert_eq!(x.grad().unwrap().item()?, 4.0);
//! # Ok::<(), rustml::RustMLError>(())
//! ```

// Compiles and runs the README examples as doctests.
#[cfg(doctest)]
#[doc = include_str!("../../README.md")]
struct ReadmeDoctests;

pub use rustml_autograd as autograd;
pub use rustml_nn as nn;
pub use rustml_nn::{mse_loss, Linear, Sgd};
pub use rustml_tensor as tensor;

pub use rustml_autograd::{IntoScalar, Scalar, Variable};
pub use rustml_core::{
    cpu, Backend, BackendRegistry, Cpu, CpuBackend, DType, DataType, Device, DeviceKind,
    FloatDType, Result, RustMLError,
};
pub use rustml_tensor::ops::TensorOps;
pub use rustml_tensor::shape::IntoShape;
pub use rustml_tensor::tensor::TensorView;
pub use rustml_tensor::{Dimension, Shape, Tensor};

/// Version of the RustML facade crate.
pub const VERSION: &str = env!("CARGO_PKG_VERSION");
