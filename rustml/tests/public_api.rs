use rustml::{DeviceKind, Result, Scalar, Tensor, TensorOps, Variable};

#[test]
fn facade_exposes_a_real_training_step() -> Result<()> {
    use rustml::{mse_loss, Linear, Sgd};
    let mut model = Linear::<f64>::new(1, 1)?;
    let input = Variable::from_vec(vec![-1.0_f64, 0.0, 1.0], [3, 1], false)?;
    let target = Variable::from_vec(vec![-1.0, 1.0, 3.0], [3, 1], false)?;
    let optimizer = Sgd::new(0.1)?;
    let prediction = model.forward(&input)?;
    let loss = mse_loss(&prediction, &target)?;
    let initial = loss.item()?;
    loss.backward()?;
    drop(loss);
    drop(prediction);
    for parameter in model.parameters_mut() {
        optimizer.step(parameter)?;
    }
    assert!(mse_loss(&model.forward(&input)?, &target)?.item()? < initial);
    let _: &rustml::nn::Linear<f64> = &model;
    Ok(())
}

#[test]
fn facade_supports_cpu_broadcasting_and_autograd() -> Result<()> {
    let matrix = Tensor::from_vec(vec![1.0f64, 2.0, 3.0, 4.0, 5.0, 6.0], [2, 3])?;
    let bias = Tensor::from_vec(vec![10.0, 20.0, 30.0], [3])?;
    let sum = (&matrix + &bias)?;
    assert_eq!(sum.device().kind(), DeviceKind::Cpu);
    assert_eq!(sum.shape().dims(), &[2, 3]);
    assert_eq!(
        sum.data().iter().copied().collect::<Vec<_>>(),
        [11.0, 22.0, 33.0, 14.0, 25.0, 36.0]
    );

    let identity = Tensor::from_vec(vec![1.0, 0.0, 0.0, 1.0], [2, 2])?;
    let product = identity.matmul(&matrix)?;
    assert_eq!(product.data(), matrix.data());

    let x = Variable::new(matrix, true);
    let bias = Variable::new(bias, true);
    let shifted = (&x + &bias)?;
    let loss = (&shifted * &shifted)?;
    loss.backward()?;
    // backward() on a non-scalar output differentiates the sum of its elements.
    assert_eq!(
        x.grad()
            .expect("x gradient")
            .data()
            .iter()
            .copied()
            .collect::<Vec<_>>(),
        [22.0, 44.0, 66.0, 28.0, 50.0, 72.0]
    );
    assert_eq!(
        bias.grad()
            .expect("bias gradient")
            .data()
            .iter()
            .copied()
            .collect::<Vec<_>>(),
        [50.0, 94.0, 138.0]
    );

    let scale = (Scalar(2.0) * &shifted)?;
    assert_eq!(scale.data().shape().dims(), &[2, 3]);
    Ok(())
}

#[test]
fn glob_import_keeps_the_core_crate_reachable() {
    mod glob {
        use rustml::*;
        pub fn shown(value: &dyn core::fmt::Debug) -> String {
            format!("{value:?} {VERSION}")
        }
    }
    assert_eq!(glob::shown(&1), format!("1 {}", rustml::VERSION));
}

#[test]
fn method_calls_work_with_tensor_ops_and_std_ops_in_scope() -> Result<()> {
    use std::ops::Add;
    let a = Tensor::<f64>::ones([2, 2]);
    assert_eq!(a.add(&a)?.data()[[0, 0]], 2.0);
    assert_eq!(a.matmul(&a)?.data()[[0, 0]], 2.0);
    Ok(())
}

#[test]
fn shape_errors_say_what_was_expected_and_what_was_given() -> Result<()> {
    fn message<T>(result: Result<T>) -> String {
        result.err().expect("shape error").to_string()
    }
    let matrix = Tensor::<f64>::ones([2, 3]);
    let other = Tensor::<f64>::ones([2, 4]);
    assert_eq!(
        message(&matrix + &other),
        "Dimension mismatch: expected a shape broadcastable with [2, 3], got [2, 4]"
    );
    assert_eq!(
        message(matrix.matmul(&other)),
        "Dimension mismatch: expected a right matmul operand with row count 3, got [2, 4]"
    );
    assert_eq!(
        message(Tensor::from_vec(vec![1.0, 2.0, 3.0], [2, 2])),
        "Dimension mismatch: expected data length 4 for shape [2, 2], got 3"
    );
    assert_eq!(
        message(matrix.reshape([5, 5])),
        "Invalid shape: [5, 5]: cannot reshape from [2, 3] to [5, 5]"
    );
    let (matrix, other) = (Variable::new(matrix, false), Variable::new(other, false));
    assert_eq!(
        message(rustml::mse_loss(&matrix, &other)),
        "Dimension mismatch: expected [2, 3], got [2, 4]"
    );
    let layer = rustml::Linear::new(2, 3)?;
    assert_eq!(
        message(layer.forward(&Variable::<f64>::ones([4, 5], false))),
        "Dimension mismatch: expected Linear input [batch, 2], got [4, 5]"
    );
    assert_eq!(
        message(layer.forward(&Variable::<f64>::ones([2], false))),
        "Dimension mismatch: expected Linear input [batch, 2], got [2]"
    );
    Ok(())
}
